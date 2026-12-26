import subprocess
from pathlib import Path


def _run(cmd: list[str]) -> None:
    try:
        subprocess.run(cmd, check=True, capture_output=True, timeout=1800)
    except FileNotFoundError as exc:
        raise RuntimeError("转码需要系统安装 ffmpeg。") from exc
    except subprocess.CalledProcessError as exc:
        tail = (exc.stderr or b"").decode("utf-8", "ignore")[-400:]
        raise RuntimeError(f"ffmpeg 转码失败：{tail}") from exc


def _result(path: Path, kind: str) -> dict:
    return {"audio": {"filename": path.name, "kind": kind, "size": path.stat().st_size}}


def make_gif(video_path: str, output_dir: str, width: int = 480, fps: int = 12) -> dict:
    out = Path(output_dir) / "output.gif"
    width = width if width in (320, 480, 640) else 480
    fps = fps if fps in (8, 12, 15) else 12
    # 调色板优化；截取前 30 秒避免 GIF 过大
    vf = f"fps={fps},scale={width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse"
    _run(["ffmpeg", "-y", "-t", "30", "-i", video_path, "-vf", vf, "-loop", "0", str(out)])
    return _result(out, "gif")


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
