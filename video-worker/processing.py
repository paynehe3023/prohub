from pathlib import Path
from typing import Callable

try:
    from .audio import analyze_bgm, extract_bgm
    from .ocr import extract_subtitles
    from .transcription import transcribe
    from .transcode import (
        compress_video, contact_sheet, convert_audio, edit_video, make_gif,
        reverse_video, set_current_job, transform_video,
    )
except ImportError:
    from audio import analyze_bgm, extract_bgm
    from ocr import extract_subtitles
    from transcription import transcribe
    from transcode import (
        compress_video, contact_sheet, convert_audio, edit_video, make_gif,
        reverse_video, set_current_job, transform_video,
    )


Progress = Callable[[int, str], None]

RESULT_KEYS = (
    "subtitles", "transcript", "bgm", "bgm_separation", "gif", "compress",
    "edit", "reverse", "transform", "contact",
    "audio_mp3", "audio_wav", "audio_m4a", "audio_ogg", "audio_flac",
)


def process_video(
    video_path: str,
    output_dir: str,
    progress: Progress,
    model_name: str = "small",
    selected_tasks: set[str] | None = None,
    options: dict | None = None,
    job_id: str = "",
) -> dict:
    set_current_job(job_id)
    selected = {"subtitle", "transcript", "bgm"} if selected_tasks is None else selected_tasks
    result = {key: None for key in RESULT_KEYS}
    task_steps = [
        ("subtitle", "ocr", extract_subtitles),
        ("transcript", "whisper", transcribe),
        ("bgm", "bgm", extract_bgm),
        ("bgm_separation", "bgm-separation", analyze_bgm),
        ("gif", "gif", make_gif),
        ("compress", "compress", compress_video),
        ("edit", "edit", edit_video),
        ("reverse", "reverse", reverse_video),
        ("transform", "transform", transform_video),
        ("contact", "contact", contact_sheet),
        ("audio_mp3", "audio-convert", convert_audio("mp3")),
        ("audio_wav", "audio-convert", convert_audio("wav")),
        ("audio_m4a", "audio-convert", convert_audio("m4a")),
        ("audio_ogg", "audio-convert", convert_audio("ogg")),
        ("audio_flac", "audio-convert", convert_audio("flac")),
    ]
    enabled_steps = [step for step in task_steps if step[0] in selected]
    opts = options or {}
    for index, (task_name, stage, worker) in enumerate(enabled_steps):
        progress(10 + int(index * 85 / max(1, len(enabled_steps))), stage)
        if task_name == "transcript":
            result[task_name] = worker(video_path, model_name)
        elif task_name == "gif":
            result[task_name] = worker(
                video_path, output_dir,
                int(opts.get("gif_width") or 480), int(opts.get("gif_fps") or 12), opts)
        elif task_name in ("edit", "reverse", "transform", "contact"):
            result[task_name] = worker(video_path, output_dir, opts)
        else:
            result[task_name] = worker(video_path, output_dir)
    progress(100, "completed")
    return result
