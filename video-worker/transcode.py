import base64
import binascii
import contextvars
import json
import math
import os
import signal
import subprocess
import threading
from pathlib import Path

# 当前任务 id（executor 线程内设置），用于取消时定位 ffmpeg 子进程
_current_job: contextvars.ContextVar[str] = contextvars.ContextVar("current_job", default="")
_processes: dict[str, subprocess.Popen] = {}
_processes_lock = threading.Lock()

SPEEDS = (0.25, 0.5, 1.5, 2.0, 4.0)
REVERSE_MAX_SECONDS = 180
GIF_MAX_SECONDS = 30
CONTACT_MAX_FRAMES = 36


def set_current_job(job_id: str) -> None:
    _current_job.set(job_id or "")


def cancel_job(job_id: str) -> bool:
    """杀掉该任务正在跑的 ffmpeg 进程组，返回是否找到进程。"""
    with _processes_lock:
        proc = _processes.get(job_id)
    if proc is None or proc.poll() is not None:
        return False
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError, OSError):
        try:
            proc.kill()
        except OSError:
            pass
    return True


def _run(cmd: list[str], timeout: int = 1800) -> None:
    job_id = _current_job.get()
    try:
        proc = subprocess.Popen(
            cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
            start_new_session=True,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("转码需要系统安装 ffmpeg。") from exc
    if job_id:
        with _processes_lock:
            _processes[job_id] = proc
    try:
        _, stderr = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        cancel_job(job_id) if job_id else proc.kill()
        try:
            proc.communicate(timeout=10)
        except Exception:
            pass
        raise RuntimeError(f"处理超时（超过 {timeout // 60} 分钟），请换更短的片段或更小的文件重试。") from exc
    finally:
        if job_id:
            with _processes_lock:
                if _processes.get(job_id) is proc:
                    _processes.pop(job_id, None)
    if proc.returncode != 0:
        tail = (stderr or b"").decode("utf-8", "ignore")[-400:]
        if proc.returncode in (-signal.SIGKILL, 137):
            raise RuntimeError("任务已取消。")
        raise RuntimeError(f"ffmpeg 转码失败：{tail}")


def _result(path: Path, kind: str, note: str = "") -> dict:
    out = {"audio": {"filename": path.name, "kind": kind, "size": path.stat().st_size}}
    if note:
        out["audio"]["note"] = note
    return out


def probe_media(media_path: str) -> dict:
    """ffprobe 读时长/尺寸/音轨；坏文件给中文错误。"""
    try:
        proc = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries",
             "format=duration:stream=codec_type,width,height,avg_frame_rate",
             "-of", "json", media_path],
            capture_output=True, timeout=60,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("转码需要系统安装 ffmpeg。") from exc
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("读取文件信息超时，请确认文件未损坏后重试。") from exc
    if proc.returncode != 0:
        raise ValueError("文件无法读取或不是有效的音视频，请确认文件未损坏、格式受支持后重试。")
    try:
        data = json.loads(proc.stdout.decode("utf-8", "ignore"))
    except json.JSONDecodeError as exc:
        raise ValueError("文件无法读取或不是有效的音视频，请确认文件未损坏后重试。") from exc
    streams = data.get("streams") or []
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    try:
        duration = float((data.get("format") or {}).get("duration") or 0)
    except (TypeError, ValueError):
        duration = 0.0
    if duration <= 0:
        raise ValueError("无法读取视频时长，文件可能已损坏，请换一个文件重试。")
    fps = 25.0
    if video:
        try:
            num, _, den = str(video.get("avg_frame_rate") or "25/1").partition("/")
            fps = float(num) / float(den or 1) or 25.0
        except (TypeError, ValueError, ZeroDivisionError):
            fps = 25.0
    return {
        "duration": duration,
        "fps": min(max(fps, 1.0), 120.0),
        "width": int(video.get("width") or 0) if video else 0,
        "height": int(video.get("height") or 0) if video else 0,
        "has_video": video is not None,
        "has_audio": has_audio,
    }


def _require_video(info: dict) -> None:
    if not info["has_video"] or info["width"] <= 0 or info["height"] <= 0:
        raise ValueError("这个文件里没有视频画面，请选择视频文件。")


def _num(value, default: float) -> float:
    try:
        v = float(value)
    except (TypeError, ValueError):
        return default
    return v if math.isfinite(v) else default


def _segment(opts: dict, duration: float, max_seconds: float | None = None) -> tuple[float, float]:
    start = max(0.0, _num(opts.get("start"), 0.0))
    end = _num(opts.get("end"), duration)
    if end <= 0 or end > duration:
        end = duration
    if start >= duration:
        raise ValueError("开始时间超出了视频时长，请重新选择片段。")
    if end <= start:
        raise ValueError("结束时间必须大于开始时间，请重新选择片段。")
    if max_seconds is not None and end - start > max_seconds:
        raise ValueError(f"片段不能超过 {int(max_seconds)} 秒，请缩短片段后重试。")
    return round(start, 3), round(end, 3)


def _atempo_chain(speed: float) -> str:
    parts = []
    remaining = speed
    while remaining > 2.0:
        parts.append("atempo=2.0")
        remaining /= 2.0
    while remaining < 0.5:
        parts.append("atempo=0.5")
        remaining /= 0.5
    parts.append(f"atempo={remaining:g}")
    return ",".join(parts)


_EVEN = "scale=trunc(iw/2)*2:trunc(ih/2)*2"


def edit_video(video_path: str, output_dir: str, options: dict | None = None) -> dict:
    """裁剪片段 + 可选变速。快速模式 stream copy（关键帧对齐），精确模式重编码。"""
    opts = options or {}
    info = probe_media(video_path)
    _require_video(info)
    start, end = _segment(opts, info["duration"])
    speed = _num(opts.get("speed"), 1.0)
    if speed != 1.0 and speed not in SPEEDS:
        raise ValueError("变速倍率只支持 0.25 / 0.5 / 1.5 / 2 / 4 倍。")
    keep_audio = bool(opts.get("keep_audio", True)) and info["has_audio"]
    mode = str(opts.get("mode") or "precise")
    out = Path(output_dir) / "edited.mp4"
    if mode == "fast":
        if speed != 1.0:
            raise ValueError("快速裁剪不重编码、不能变速，请改用精确裁剪或把倍率设回 1 倍。")
        cmd = ["ffmpeg", "-y", "-ss", str(start), "-t", str(round(end - start, 3)),
               "-i", video_path, "-map", "0:v:0"]
        if keep_audio:
            cmd += ["-map", "0:a:0"]
        cmd += ["-c", "copy", "-avoid_negative_ts", "make_zero",
                "-movflags", "+faststart", str(out)]
        try:
            _run(cmd)
            return _result(out, "video", "快速裁剪按关键帧对齐，起止可能偏差几秒。")
        except RuntimeError as exc:
            if "已取消" in str(exc) or "超时" in str(exc):
                raise
            # 编码不兼容 mp4 容器等：自动降级精确重编码并明说
            note = "快速裁剪失败（编码与 MP4 不兼容），已自动改为精确重编码。"
    else:
        note = ""
    vf = _EVEN
    af = None
    if speed != 1.0:
        vf = f"setpts=PTS/{speed:g},{_EVEN}"
        af = _atempo_chain(speed)
    cmd = ["ffmpeg", "-y", "-ss", str(start), "-t", str(round(end - start, 3)),
           "-i", video_path,
           "-map", "0:v:0", "-vf", vf,
           "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p"]
    if keep_audio:
        cmd += ["-map", "0:a:0"]
        if af:
            cmd += ["-af", af]
        cmd += ["-c:a", "aac", "-b:a", "128k"]
    else:
        cmd += ["-an"]
    cmd += ["-movflags", "+faststart", str(out)]
    _run(cmd)
    return _result(out, "video", note)


def reverse_video(video_path: str, output_dir: str, options: dict | None = None) -> dict:
    opts = options or {}
    info = probe_media(video_path)
    _require_video(info)
    if info["duration"] > REVERSE_MAX_SECONDS:
        raise ValueError(
            f"倒放需要把整段画面载入内存，只支持 {REVERSE_MAX_SECONDS // 60} 分钟以内的视频"
            f"（当前约 {info['duration'] / 60:.1f} 分钟），请先裁剪片段再倒放。")
    # reverse 滤镜把全部帧解码驻留内存：按 w*h*1.5*fps*时长 估算，超 1.2GB 拒绝
    est_bytes = info["width"] * info["height"] * 1.5 * info["fps"] * info["duration"]
    if est_bytes > 1.2e9:
        raise ValueError(
            "视频分辨率/帧率/时长组合过大，倒放会耗尽内存（约需 "
            f"{est_bytes / 1e9:.1f}GB），请先裁剪短片段或压缩到 720p 以内再倒放。")
    reverse_audio = bool(opts.get("reverse_audio", True)) and info["has_audio"]
    out = Path(output_dir) / "reversed.mp4"
    cmd = ["ffmpeg", "-y", "-i", video_path, "-map", "0:v:0",
           "-vf", f"reverse,{_EVEN}",
           "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p"]
    if reverse_audio:
        cmd += ["-map", "0:a:0", "-af", "areverse", "-c:a", "aac", "-b:a", "128k"]
    else:
        cmd += ["-an"]
    cmd += ["-movflags", "+faststart", str(out)]
    _run(cmd)
    return _result(out, "video")


_ASPECTS = {"9:16": 9 / 16, "1:1": 1.0, "16:9": 16 / 9, "4:3": 4 / 3}
_POSITIONS = {
    "tl": "16:16", "tr": "main_w-overlay_w-16:16",
    "bl": "16:main_h-overlay_h-16", "br": "main_w-overlay_w-16:main_h-overlay_h-16",
}


def transform_video(video_path: str, output_dir: str, options: dict | None = None) -> dict:
    """比例裁切 / 旋转 / 翻转 / 文字水印（前端渲染的透明 PNG 叠加，中文不豆腐）。"""
    opts = options or {}
    info = probe_media(video_path)
    _require_video(info)
    filters: list[str] = []
    rotate = int(_num(opts.get("rotate"), 0)) % 360
    if rotate == 90:
        filters.append("transpose=1")
    elif rotate == 180:
        filters += ["hflip", "vflip"]
    elif rotate == 270:
        filters.append("transpose=2")
    elif rotate != 0:
        raise ValueError("旋转只支持 0 / 90 / 180 / 270 度。")
    if opts.get("flip"):
        filters.append("hflip")
    aspect = str(opts.get("aspect") or "")
    if aspect:
        ratio = _ASPECTS.get(aspect)
        if ratio is None:
            raise ValueError("比例只支持 9:16 / 1:1 / 16:9 / 4:3。")
        # 居中裁到目标比例，尺寸取偶数
        filters.append(
            f"crop='min(iw,ih*{ratio:.6f})':'min(ih,iw/{ratio:.6f})',"
            "scale=trunc(iw/2)*2:trunc(ih/2)*2")
    else:
        filters.append(_EVEN)

    watermark_path: Path | None = None
    wm_b64 = str(opts.get("watermark_png") or "")
    if wm_b64:
        if len(wm_b64) > 700_000:
            raise ValueError("水印图片过大，请缩短水印文字后重试。")
        try:
            raw = base64.b64decode(wm_b64, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("水印图片无效，请重新输入水印文字。") from exc
        if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("水印图片无效，请重新输入水印文字。")
        watermark_path = Path(output_dir) / "watermark.png"
        watermark_path.write_bytes(raw)

    out = Path(output_dir) / "transformed.mp4"
    try:
        if watermark_path is not None:
            pos = _POSITIONS.get(str(opts.get("watermark_pos") or "br"), _POSITIONS["br"])
            chain = ",".join(filters)
            # 水印最宽占画面 60%：按变换后输出宽度在 Python 里算缩放，避免窄裁切时溢出
            out_w, out_h = info["width"], info["height"]
            if rotate in (90, 270):
                out_w, out_h = out_h, out_w
            if aspect:
                ratio = _ASPECTS[aspect]
                out_w = min(out_w, out_h * ratio)
            wm_filter = ""
            try:
                from PIL import Image
                with Image.open(watermark_path) as wm_img:
                    wm_w = wm_img.width
                if wm_w > out_w * 0.6:
                    wm_filter = f"scale={max(2, int(out_w * 0.6))}:-1"
            except Exception:
                wm_filter = ""
            wm_chain = f"[1:v]{wm_filter}[wm];" if wm_filter else ""
            wm_ref = "[wm]" if wm_filter else "[1:v]"
            fc = f"[0:v]{chain}[base];{wm_chain}[base]{wm_ref}overlay={pos}[v]"
            cmd = ["ffmpeg", "-y", "-i", video_path, "-i", str(watermark_path),
                   "-filter_complex", fc, "-map", "[v]"]
        else:
            cmd = ["ffmpeg", "-y", "-i", video_path, "-map", "0:v:0",
                   "-vf", ",".join(filters)]
        cmd += ["-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p"]
        if info["has_audio"]:
            cmd += ["-map", "0:a:0", "-c:a", "aac", "-b:a", "128k"]
        else:
            cmd += ["-an"]
        cmd += ["-movflags", "+faststart", str(out)]
        _run(cmd)
    finally:
        if watermark_path is not None:
            watermark_path.unlink(missing_ok=True)
    return _result(out, "video")


def make_gif(video_path: str, output_dir: str, width: int = 480, fps: int = 12,
             options: dict | None = None) -> dict:
    opts = options or {}
    info = probe_media(video_path)
    _require_video(info)
    width = int(_num(opts.get("gif_width"), width))
    fps = int(_num(opts.get("gif_fps"), fps))
    width = width if width in (320, 480, 640) else 480
    fps = fps if fps in (8, 12, 15, 24) else 12
    start, end = _segment(opts, info["duration"])
    if end - start > GIF_MAX_SECONDS:
        end = start + GIF_MAX_SECONDS
    quality = str(opts.get("gif_quality") or "medium")
    colors, dither = {
        "high": (256, "sierra2_4a"),
        "medium": (128, "bayer:bayer_scale=3"),
        "low": (64, "none"),
    }.get(quality, (128, "bayer:bayer_scale=3"))
    out = Path(output_dir) / "output.gif"
    vf = (f"fps={fps},scale={width}:-2:flags=lanczos,split[s0][s1];"
          f"[s0]palettegen=max_colors={colors}[p];[s1][p]paletteuse=dither={dither}")
    _run(["ffmpeg", "-y", "-ss", str(start), "-t", str(round(end - start, 3)),
          "-i", video_path, "-vf", vf, "-loop", "0", str(out)])
    return _result(out, "gif")


def _fmt_ts(seconds: float) -> str:
    m, s = divmod(max(0.0, seconds), 60)
    return f"{int(m):02d}:{s:04.1f}"


def contact_sheet(video_path: str, output_dir: str, options: dict | None = None) -> dict:
    """抽帧拼联系表：逐帧抽图（可选时间戳角标）后 PIL 拼网格。"""
    from PIL import Image, ImageDraw

    opts = options or {}
    info = probe_media(video_path)
    _require_video(info)
    duration = info["duration"]
    mode = str(opts.get("mode") or "count")
    if mode == "interval":
        interval = _num(opts.get("interval"), 5.0)
        if interval < 0.5:
            raise ValueError("抽帧间隔至少 0.5 秒。")
        stamps = []
        t = 0.0
        while t < duration and len(stamps) < CONTACT_MAX_FRAMES:
            stamps.append(t)
            t += interval
    else:
        count = int(_num(opts.get("count"), 12))
        count = max(4, min(CONTACT_MAX_FRAMES, count))
        stamps = [duration * (i + 0.5) / count for i in range(count)]
    if not stamps:
        raise ValueError("没有可抽取的画面，请确认视频时长。")
    columns = max(2, min(8, int(_num(opts.get("columns"), 4))))
    show_ts = bool(opts.get("timestamp", True))
    fmt = "jpg" if str(opts.get("format") or "png") == "jpg" else "png"
    thumb_w = 320

    out_dir = Path(output_dir)
    thumbs: list[Path] = []
    try:
        for i, t in enumerate(stamps):
            thumb = out_dir / f"frame_{i:02d}.png"
            vf = f"scale={thumb_w}:-2"
            if show_ts:
                label = _fmt_ts(t).replace(":", "\\:")
                vf += (f",drawtext=text='{label}':fontsize=20:fontcolor=white:"
                       "box=1:boxcolor=black@0.55:boxborderw=6:x=8:y=h-th-8")
            _run(["ffmpeg", "-y", "-ss", str(round(t, 3)), "-i", video_path,
                  "-frames:v", "1", "-vf", vf, str(thumb)], timeout=300)
            if thumb.is_file():
                thumbs.append(thumb)
        if not thumbs:
            raise ValueError("抽帧失败，视频可能已损坏，请换一个文件重试。")
        images = [Image.open(p).convert("RGB") for p in thumbs]
        cell_w = max(im.width for im in images)
        cell_h = max(im.height for im in images)
        rows = math.ceil(len(images) / columns)
        gap = 8
        sheet = Image.new("RGB", (columns * cell_w + (columns + 1) * gap,
                                  rows * cell_h + (rows + 1) * gap), (24, 24, 27))
        for i, im in enumerate(images):
            x = gap + (i % columns) * (cell_w + gap)
            y = gap + (i // columns) * (cell_h + gap)
            sheet.paste(im, (x + (cell_w - im.width) // 2, y + (cell_h - im.height) // 2))
        out = out_dir / f"contact-sheet.{fmt}"
        if fmt == "jpg":
            sheet.save(out, quality=88)
        else:
            sheet.save(out)
        return _result(out, "image", f"共 {len(images)} 帧，{columns} 列 × {rows} 行。")
    finally:
        for thumb in thumbs:
            thumb.unlink(missing_ok=True)


def compress_video(video_path: str, output_dir: str) -> dict:
    out = Path(output_dir) / "compressed.mp4"
    # H.264 CRF 28 + 最高 720p + AAC 96k，体积优先
    _run([
        "ffmpeg", "-y", "-i", video_path,
        "-vf", "scale='min(1280,iw)':-2",
        "-c:v", "libx264", "-crf", "28", "-preset", "medium",
        "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
        str(out),
    ])
    return _result(out, "video")


def convert_audio(fmt: str):
    def worker(media_path: str, output_dir: str) -> dict:
        out = Path(output_dir) / f"audio.{fmt}"
        codecs = {
            "mp3": ["-codec:a", "libmp3lame", "-q:a", "2"],
            "wav": ["-codec:a", "pcm_s16le"],
            "m4a": ["-codec:a", "aac", "-b:a", "160k"],
            "ogg": ["-codec:a", "libvorbis", "-q:a", "5"],
            "flac": ["-codec:a", "flac"],
        }
        _run(["ffmpeg", "-y", "-i", media_path, "-vn", *codecs[fmt], str(out)])
        return _result(out, "audio")
    return worker
