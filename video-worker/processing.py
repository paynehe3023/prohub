from pathlib import Path
from typing import Callable

try:
    from .audio import analyze_bgm, extract_bgm
    from .ocr import extract_subtitles
    from .transcription import transcribe
    from .transcode import compress_video, convert_audio, make_gif
except ImportError:
    from audio import analyze_bgm, extract_bgm
    from ocr import extract_subtitles
    from transcription import transcribe
    from transcode import compress_video, convert_audio, make_gif


Progress = Callable[[int, str], None]


def process_video(
    video_path: str,
    output_dir: str,
    progress: Progress,
    model_name: str = "small",
    selected_tasks: set[str] | None = None,
    options: dict | None = None,
) -> dict:
    selected = {"subtitle", "transcript", "bgm"} if selected_tasks is None else selected_tasks
    result = {"subtitles": None, "transcript": None, "bgm": None, "bgm_separation": None,
              "gif": None, "compress": None, "audio_mp3": None, "audio_wav": None,
              "audio_m4a": None, "audio_ogg": None, "audio_flac": None}
    task_steps = [
        ("subtitle", "ocr", extract_subtitles),
        ("transcript", "whisper", transcribe),
        ("bgm", "bgm", extract_bgm),
        ("bgm_separation", "bgm-separation", analyze_bgm),
        ("gif", "gif", make_gif),
        ("compress", "compress", compress_video),
        ("audio_mp3", "audio-convert", convert_audio("mp3")),
        ("audio_wav", "audio-convert", convert_audio("wav")),
        ("audio_m4a", "audio-convert", convert_audio("m4a")),
        ("audio_ogg", "audio-convert", convert_audio("ogg")),
        ("audio_flac", "audio-convert", convert_audio("flac")),
    ]
    enabled_steps = [step for step in task_steps if step[0] in selected]
    for index, (task_name, stage, worker) in enumerate(enabled_steps):
        progress(10 + int(index * 85 / max(1, len(enabled_steps))), stage)
        if task_name == "transcript":
            result[task_name] = worker(video_path, model_name)
        elif task_name == "gif":
            opts = options or {}
            result[task_name] = worker(video_path, output_dir, int(opts.get("gif_width") or 480), int(opts.get("gif_fps") or 12))
        elif task_name == "bgm_separation":
            result[task_name] = worker(video_path, output_dir)
        else:
            result[task_name] = worker(video_path, output_dir)
    progress(100, "completed")
    return result
