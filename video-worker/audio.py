import asyncio
import json
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path


def _export_audio(source, path: Path, sample_rate: int) -> None:
    import soundfile as sf

    data = source.detach().cpu().numpy()
    if data.ndim == 2:
        data = data.mean(axis=0)
    sf.write(str(path), data, sample_rate)


def _change_points(y, sr: int) -> list[float]:
    import librosa

    onset = librosa.onset.onset_strength(y=y, sr=sr)
    times = librosa.frames_to_time(range(len(onset)), sr=sr)
    peaks = librosa.util.peak_pick(onset, pre_max=3, post_max=3, pre_avg=3, post_avg=5, delta=0.5, wait=10)
    points = [0.0, *[float(times[index]) for index in peaks]]
    return sorted({round(point, 3) for point in points if point > 0})


def _track_info(track: dict, source: str = "shazam") -> dict:
    share = track.get("share") or {}
    sections = track.get("sections") or []
    metadata = sections[0].get("metadata") if sections else []
    album = next(
        (item.get("text") for item in metadata or [] if item.get("title") == "Album"),
        None,
    )
    title_zh = track.get("title_zh") or track.get("title_zh_cn")
    artist_zh = track.get("artist_zh") or track.get("artist_zh_cn")
    return {
        "status": "matched" if track else "not_found",
        "source": source,
        "title": track.get("title"),
        "title_zh": title_zh,
        "artist": track.get("subtitle") or track.get("artist"),
        "artist_zh": artist_zh,
        "album": album or track.get("album"),
        "key": track.get("key"),
        "source_url": share.get("href") or track.get("url") or track.get("source_url"),
    }


def _safe_filename(value: str) -> str:
    cleaned = "".join("_" if char in '\\\/:*?\"<>|' else char for char in value)
    return " ".join(cleaned.split()).strip() or "未命名"


def _rename_audio(path: Path, identification: dict) -> Path:
    title = identification.get("title_zh") or identification.get("title")
    artist = identification.get("artist_zh") or identification.get("artist")
    if not title or not artist:
        return path
    target = path.with_name(f"{_safe_filename(title)}_{_safe_filename(artist)}{path.suffix}")
    if target != path:
        path.replace(target)
    return target


async def _recognize_file(path: Path) -> dict:
    try:
        from shazamio import Shazam
        match = await Shazam().recognize(str(path))
        shazam = _track_info(match.get("track") or {}, "shazam")
    except Exception as exc:
        shazam = {"status": "failed", "source": "shazam", "error": str(exc)}
    if shazam.get("status") != "matched":
        return shazam

    candidates = [shazam]
    for source, recognizer in (("netease", _recognize_netease), ("qq", _recognize_qq)):
        try:
            match = await recognizer(shazam)
            if match:
                candidates.append(_track_info(match, source))
        except Exception:
            continue
    # 国内平台结果必须与 Shazam 识别的歌名/歌手相似才采用，否则保留 Shazam 原始结果，
    # 避免搜索第一条张冠李戴。candidates 一并返回，前端可展示各平台结果。
    verified = [c for c in candidates[1:] if _similar(c, shazam)]
    best = next((c for c in verified if c.get("source") == "netease"),
                next((c for c in verified if c.get("source") == "qq"), shazam))
    return {**best, "candidates": candidates}


def _norm(text) -> str:
    import re
    return re.sub(r"[^0-9a-z\u4e00-\u9fff]+", "", (text or "").lower())


def _similar(candidate: dict, reference: dict) -> bool:
    from difflib import SequenceMatcher
    ct, rt = _norm(candidate.get("title")), _norm(reference.get("title"))
    ca, ra = _norm(candidate.get("artist")), _norm(reference.get("artist"))
    if not ct or not rt:
        return False
    title_ok = ct in rt or rt in ct or SequenceMatcher(None, ct, rt).ratio() >= 0.6
    artist_ok = not ca or not ra or ca in ra or ra in ca or SequenceMatcher(None, ca, ra).ratio() >= 0.5
    return title_ok and artist_ok


async def _recognize_netease(query: dict) -> dict | None:
    params = urllib.parse.urlencode({"s": f'{query.get("title", "")} {query.get("artist", "")}', "type": 1, "limit": 5})
    payload = await _music_search("https://music.163.com/api/search/get/web?" + params)
    songs = (payload.get("result") or {}).get("songs") or []
    song = next((item for item in songs if _similar(
        {"title": item.get("name"), "artist": "、".join(a.get("name", "") for a in item.get("artists") or [])}, query)), None)
    if not song:
        return None
    artists = song.get("artists") or []
    return {"title": song.get("name"), "artist": "、".join(item.get("name", "") for item in artists), "album": (song.get("album") or {}).get("name"), "source_url": f'https://music.163.com/#/song?id={song.get("id")}' }


async def _recognize_qq(query: dict) -> dict | None:
    params = urllib.parse.urlencode({"w": f'{query.get("title", "")} {query.get("artist", "")}', "format": "json", "n": 5, "p": 1})
    payload = await _music_search("https://c.y.qq.com/soso/fcgi-bin/client_search_cp?" + params)
    songs = ((payload.get("data") or {}).get("song") or {}).get("list") or []
    song = next((item for item in songs if _similar(
        {"title": item.get("songname"), "artist": "、".join(a.get("name", "") for a in item.get("singer") or [])}, query)), None)
    if not song:
        return None
    artists = song.get("singer") or []
    return {"title": song.get("songname"), "artist": "、".join(item.get("name", "") for item in artists), "album": song.get("albumname"), "source_url": f'https://y.qq.com/n/ryqq/song/{song.get("songmid")}' }


async def _music_search(url: str) -> dict:
    def request() -> dict:
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=8) as response:
            return json.loads(response.read().decode("utf-8-sig"))
    return await asyncio.to_thread(request)


async def _recognize_segments(segment_paths: list[tuple[float, float, Path]]) -> list[dict]:
    results = []
    for start, end, path in segment_paths:
        result = await _recognize_file(path)
        results.append({"start": start, "end": end, **result})
    return results


def extract_bgm(video_path: str, output_dir: str) -> dict:
    output = Path(output_dir)
    mp3_path = output / "bgm.mp3"
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", video_path, "-vn", "-ac", "2", "-codec:a", "libmp3lame", "-q:a", "2", str(mp3_path)],
            check=True,
            capture_output=True,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("BGM 提取需要系统安装 ffmpeg。") from exc
    except subprocess.CalledProcessError as exc:
        raise RuntimeError("无法从视频提取 BGM 音频。") from exc
    try:
        identification = asyncio.run(_recognize_file(mp3_path))
    except ImportError:
        identification = {"status": "unavailable", "error": "请安装 shazamio 以启用音乐识别。"}
    if identification.get("status") != "matched":
        # 人声盖过 BGM 时整段识别常失败：分离出伴奏后再识别一次
        try:
            wav_path = output / "audio-sep.wav"
            subprocess.run(["ffmpeg", "-y", "-i", video_path, "-vn", "-ac", "1", "-ar", "22050", str(wav_path)],
                           check=True, capture_output=True)
            separated = _separate_bgm(wav_path, output / "bgm-separated.wav")
            retry = asyncio.run(_recognize_file(separated))
            if retry.get("status") == "matched":
                identification = {**retry, "via": "separation"}
        except Exception:
            pass

    mp3_path = _rename_audio(mp3_path, identification)
    return {
        "duration": None,
        "identification": identification,
        "source_url": identification.get("source_url"),
        "audio": {"filename": mp3_path.name, "path": str(mp3_path), "format": "mp3"},
    }


def _separate_bgm(wav_path: Path, bgm_path: Path) -> Path:
    import torch
    from demucs.apply import apply_model
    from demucs.audio import AudioFile
    from demucs.pretrained import get_model
    model = get_model("htdemucs")
    model.cpu().eval()
    wav = AudioFile(str(wav_path)).read(streams=0, samplerate=model.samplerate, channels=model.audio_channels)
    with torch.no_grad():
        separated = apply_model(model, wav[None], device="cpu", shifts=0, overlap=0.1)[0]
    bgm = sum(separated[i] for i, name in enumerate(model.sources) if name != "vocals")
    _export_audio(bgm, bgm_path, model.samplerate)
    return bgm_path


def analyze_bgm(video_path: str, output_dir: str) -> dict:
    try:
        import librosa
    except ImportError as exc:
        raise RuntimeError("BGM 分析不可用：请安装 librosa。") from exc

    output = Path(output_dir)
    wav_path = output / "audio.wav"
    try:
        subprocess.run(["ffmpeg", "-y", "-i", video_path, "-vn", "-ac", "1", "-ar", "22050", str(wav_path)], check=True, capture_output=True)
    except FileNotFoundError as exc:
        raise RuntimeError("BGM 分析需要系统安装 ffmpeg。") from exc
    except subprocess.CalledProcessError as exc:
        raise RuntimeError("无法从视频提取音频，BGM 分析已停止。") from exc

    y, sr = librosa.load(str(wav_path), sr=None, mono=True)
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    tempo_value = float(tempo[0]) if hasattr(tempo, "__len__") else float(tempo)
    duration = float(len(y) / sr) if sr else 0.0
    result = {
        "duration": round(duration, 2),
        "sample_rate": sr,
        "tempo": round(tempo_value, 2),
        "rms": round(float(librosa.feature.rms(y=y).mean()), 6),
        "spectral_centroid": round(float(librosa.feature.spectral_centroid(y=y, sr=sr).mean()), 2),
        "segments": [],
    }
    bgm_path = output / "bgm-separated.wav"
    mp3_path = output / "bgm-separated.mp3"
    try:
        _separate_bgm(wav_path, bgm_path)
        result["separation"] = {"status": "completed", "sources": ["drums", "bass", "other", "vocals"], "path": str(bgm_path)}
    except ImportError:
        result["separation"] = {"status": "unavailable", "error": "请安装 demucs 以启用人声/BGM 源分离。"}
        bgm_path = wav_path
    except Exception as exc:
        result["separation"] = {"status": "failed", "error": f"Demucs 分离失败：{exc}"}
        bgm_path = wav_path

    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(bgm_path), "-codec:a", "libmp3lame", "-q:a", "2", str(mp3_path)],
            check=True,
            capture_output=True,
        )
        result["audio"] = {"filename": mp3_path.name, "path": str(mp3_path), "format": "mp3"}
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        result["audio"] = {"filename": bgm_path.name, "path": str(bgm_path), "format": "wav", "error": f"MP3 导出失败：{exc}"}

    try:
        bgm_y, bgm_sr = librosa.load(str(bgm_path), sr=None, mono=True)
        # 固定窗口切片逐段识别（每 10 秒取 12 秒样本），多首 BGM 分段命中；
        # 相邻同曲合并成一段。最多 30 段，覆盖约 5 分钟。
        slices = []
        sf = __import__("soundfile")
        start = 0.0
        while start < duration and len(slices) < 30:
            end = min(duration, start + 12)
            if end - start >= 5:
                slice_path = output / f"bgm-{len(slices):04d}.wav"
                sf.write(str(slice_path), bgm_y[int(start * bgm_sr):int(end * bgm_sr)], bgm_sr)
                slices.append((round(start, 1), round(end, 1), slice_path))
            start += 10
        try:
            from shazamio import Shazam  # noqa: F401
            raw = asyncio.run(_recognize_segments(slices))
            merged = []
            for seg in raw:
                key = (seg.get("title"), seg.get("artist")) if seg.get("status") == "matched" else None
                if merged and key and merged[-1].get("_key") == key:
                    merged[-1]["end"] = seg["end"]
                else:
                    merged.append({**seg, "_key": key})
            for index, seg in enumerate(merged):
                seg.pop("_key", None)
                # 每段切一份 MP3 供单独下载
                label = _safe_filename(seg.get("title_zh") or seg.get("title") or "未识别")
                seg_name = f"segment-{index + 1:02d}-{label}.mp3"
                seg_path = output / seg_name
                try:
                    subprocess.run(
                        ["ffmpeg", "-y", "-ss", str(seg["start"]), "-to", str(seg["end"]),
                         "-i", str(bgm_path), "-codec:a", "libmp3lame", "-q:a", "2", str(seg_path)],
                        check=True, capture_output=True)
                    seg["file"] = {"filename": seg_name, "format": "mp3"}
                except Exception:
                    pass
            result["segments"] = merged
        except ImportError:
            result["segments"] = [{"start": start, "end": end, "status": "unavailable", "error": "请安装 shazamio 以启用音乐识别。"} for start, end, _ in slices]
    except Exception as exc:
        result["segments"] = [{"start": 0.0, "end": round(duration, 3), "status": "failed", "error": f"BGM 变点切片失败：{exc}"}]

    matched = next((segment for segment in result["segments"] if segment.get("status") == "matched"), None)
    result["identification"] = matched or {"status": "not_found" if result["segments"] else "unavailable"}
    if result["identification"].get("source_url"):
        result["source_url"] = result["identification"]["source_url"]
    if result.get("audio", {}).get("filename"):
        separated_path = _rename_audio(Path(result["audio"]["path"]), result["identification"])
        result["audio"]["filename"] = separated_path.name
        result["audio"]["path"] = str(separated_path)
    return result
