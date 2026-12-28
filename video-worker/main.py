import asyncio
import json
import os
import shutil
import uuid
from pathlib import Path

from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

try:
    from .models import Job
    from .tasks import JobManager
except ImportError:
    from models import Job
    from tasks import JobManager

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = Path(os.getenv("VIDEO_WORKER_DATA", BASE_DIR / "data"))
UPLOAD_STAGING_DIR = Path(os.getenv("VIDEO_WORKER_UPLOAD_STAGING", UPLOAD_DIR / "staging"))
UPLOAD_STAGING_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_BYTES = int(os.getenv("VIDEO_WORKER_MAX_UPLOAD_BYTES", str(2 * 1024 * 1024 * 1024)))
VALID_TASKS = {"subtitle", "transcript", "bgm", "bgm_separation", "gif", "compress",
               "edit", "reverse", "transform", "contact",
               "audio_mp3", "audio_wav", "audio_m4a", "audio_ogg", "audio_flac"}
manager = JobManager(str(UPLOAD_DIR))
app = FastAPI(title="ProHub Video Worker", version="1.0.0")
CORS_ORIGINS = [origin.strip() for origin in os.getenv("VIDEO_WORKER_CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])


@app.post("/ocr")
async def ocr_image(file: UploadFile = File(...), lang: str = Form("chi_sim+eng")) -> dict:
    data = await file.read()
    if not data:
        raise HTTPException(400, "没有收到图片文件，请重新选择图片")
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(413, "图片不能超过 15MB")
    if lang not in {"chi_sim+eng", "chi_sim", "eng"}:
        lang = "chi_sim+eng"
    try:
        import io
        import pytesseract
        from PIL import Image
        image = Image.open(io.BytesIO(data)).convert("RGB")
        # 过小图片放大提升识别率
        if max(image.size) < 1200:
            scale = 1200 / max(image.size)
            image = image.resize((int(image.width * scale), int(image.height * scale)))
        text = pytesseract.image_to_string(image, lang=lang)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, "识别失败：图片无法读取，请确认是 JPG/PNG/WebP 图片且未损坏后重试")
    return {"text": text.strip(), "lang": lang}


@app.post("/ocr-boxes")
async def ocr_boxes_image(file: UploadFile = File(...)) -> dict:
    """截图隐私打码服务器识别：返回行级文本框，图片只在内存处理、不落盘。"""
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(413, "图片不能超过 15MB")
    try:
        try:
            from .ocr import ocr_boxes
        except ImportError:
            from ocr import ocr_boxes
        return ocr_boxes(data)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, "识别失败：图片无法读取，请确认是 JPG/PNG/WebP 图片且未损坏后重试")


_face_semaphore = asyncio.Semaphore(2)


def _face_detect_sync(data: bytes) -> dict:
    import cv2
    import numpy as np
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("decode")
    h, w = img.shape[:2]
    if max(w, h) > 12000 or w * h > 60_000_000:
        raise ValueError("too_large")
    model = str(BASE_DIR / "face_detection_yunet_2023mar.onnx")
    faces = []
    for scale in (1.0, 2.0, 0.5):
        sw, sh = int(w * scale), int(h * scale)
        if max(sw, sh) > 3200 or min(sw, sh) < 64:
            continue
        resized = cv2.resize(img, (sw, sh)) if scale != 1.0 else img
        det = cv2.FaceDetectorYN.create(model, "", (sw, sh), 0.5, 0.3, 300)
        _, dets = det.detect(resized)
        if dets is None:
            continue
        for d in dets:
            faces.append({
                "x": float(d[0] / scale), "y": float(d[1] / scale),
                "width": float(d[2] / scale), "height": float(d[3] / scale),
                "score": float(d[14]),
            })
    faces.sort(key=lambda f: -f["score"])
    kept = []
    for f in faces:
        dup = False
        for k in kept:
            ix = max(0, min(k["x"] + k["width"], f["x"] + f["width"]) - max(k["x"], f["x"]))
            iy = max(0, min(k["y"] + k["height"], f["y"] + f["height"]) - max(k["y"], f["y"]))
            inter = ix * iy
            union = k["width"] * k["height"] + f["width"] * f["height"] - inter
            if union > 0 and (inter / union > 0.3 or inter / min(k["width"] * k["height"], f["width"] * f["height"]) > 0.6):
                dup = True
                break
        if not dup:
            kept.append(f)
    return {"faces": kept, "width": w, "height": h}


@app.post("/face-detect")
async def face_detect(file: UploadFile = File(...)) -> dict:
    """人脸打码精准模式：YuNet 服务端检测，图片只在内存处理、不落盘。"""
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(413, "图片不能超过 15MB")
    async with _face_semaphore:
        try:
            loop = asyncio.get_running_loop()
            return await loop.run_in_executor(None, _face_detect_sync, data)
        except ValueError as exc:
            if str(exc) == "too_large":
                raise HTTPException(413, "图片尺寸过大（单边超过 12000px 或总像素超过 6000 万），请先缩小再试")
            raise HTTPException(400, "检测失败：图片无法读取，请确认是 JPG/PNG/WebP 图片且未损坏后重试")
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(400, "检测失败：图片无法读取，请确认是 JPG/PNG/WebP 图片且未损坏后重试")


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "video-worker"}


@app.post("/uploads/complete", status_code=202)
async def complete_upload(payload: dict = Body(...)) -> dict:
    source_path = Path(str(payload.get("file_path", ""))).resolve()
    shared_root = UPLOAD_STAGING_DIR.resolve()
    if shared_root not in source_path.parents or not source_path.is_file():
        raise HTTPException(400, "上传文件不存在或尚未完成。")
    filename = str(payload.get("filename") or source_path.name)
    requested_tasks = payload.get("tasks", [])
    if not isinstance(requested_tasks, list):
        raise HTTPException(400, "tasks 必须是 JSON 数组。")
    selected_tasks = {task for task in requested_tasks if task in VALID_TASKS}
    if not selected_tasks:
        raise HTTPException(400, "至少选择一个有效任务。")
    job_id = uuid.uuid4().hex
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    video_path = job_dir / f"input{source_path.suffix.lower() or '.mp4'}"
    shutil.move(str(source_path), video_path)
    job = Job(id=job_id, video_path=str(video_path), filename=filename)
    manager.create(job)
    asyncio.create_task(manager.run(job, str(payload.get("whisper_model") or "small"), selected_tasks, payload.get("options") if isinstance(payload.get("options"), dict) else {}))
    return job.public()


@app.post("/jobs", status_code=202)
async def create_job(
    video: UploadFile = File(...),
    tasks: str = Form("[\"subtitle\", \"transcript\", \"bgm\"]"),
    whisper_model: str = Form("small"),
    options: str = Form("{}"),
) -> dict:
    suffix = Path(video.filename or "video.mp4").suffix.lower() or ".mp4"
    if suffix not in {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v"}:
        raise HTTPException(415, "仅支持 mp4、mov、mkv、avi、webm、m4v 视频文件。")
    job_id = uuid.uuid4().hex
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    video_path = job_dir / f"input{suffix}"
    size = 0
    try:
        with video_path.open("wb") as output:
            while chunk := await video.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(413, "视频文件超过大小限制。")
                output.write(chunk)
    except Exception:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise
    finally:
        await video.close()
    try:
        requested_tasks = json.loads(tasks)
        if not isinstance(requested_tasks, list):
            raise ValueError
    except (TypeError, ValueError, json.JSONDecodeError) as exc:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(400, "tasks 必须是 JSON 数组。") from exc
    selected_tasks = {task for task in requested_tasks if task in VALID_TASKS}
    if not selected_tasks:
        shutil.rmtree(job_dir, ignore_errors=True)
        raise HTTPException(400, "至少选择一个有效任务。")
    try:
        parsed_options = json.loads(options)
        if not isinstance(parsed_options, dict):
            raise ValueError
    except (TypeError, ValueError, json.JSONDecodeError):
        parsed_options = {}
    job = Job(id=job_id, video_path=str(video_path), filename=video.filename or video_path.name)
    manager.create(job)
    asyncio.create_task(manager.run(job, whisper_model, selected_tasks, parsed_options))
    return job.public()


@app.get("/jobs/{job_id}")
def get_job(job_id: str) -> dict:
    job = manager.get(job_id)
    if not job:
        raise HTTPException(404, "任务不存在。")
    return job.public()


@app.get("/jobs/{job_id}/events")
async def job_events(job_id: str) -> StreamingResponse:
    if not manager.get(job_id):
        raise HTTPException(404, "任务不存在。")
    async def event_stream():
        async for event in manager.stream(job_id):
            yield f"event: progress\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"
    return StreamingResponse(event_stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/jobs/{job_id}/files/{filename}")
def download_job_file(job_id: str, filename: str):
    job = manager.get(job_id)
    if not job:
        raise HTTPException(404, "任务不存在。")
    job_dir = Path(job.video_path).parent.resolve()
    file_path = (job_dir / filename).resolve()
    if job_dir not in file_path.parents or not file_path.is_file():
        raise HTTPException(404, "文件不存在。")
    return FileResponse(file_path, filename=file_path.name)


@app.delete("/jobs/{job_id}", status_code=204)
def delete_job(job_id: str):
    job = manager.get(job_id)
    if not job:
        raise HTTPException(404, "任务不存在。")
    manager.remove(job_id)
    return None
