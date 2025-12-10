from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import whisper
import tempfile
import shutil
import os
import uuid

app = FastAPI(title="Audio Transcription API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

# Whisper modelini yuklash (katta fayllar uchun "medium" tavsiya qilinadi)
model = whisper.load_model("small")


@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    # Unikal fayl nomi yaratish
    file_suffix = os.path.splitext(audio.filename)[-1] or ".webm"
    tmp_file_path = f"tmp_{uuid.uuid4().hex}{file_suffix}"

    try:
        # Faylni vaqtincha saqlash
        with open(tmp_file_path, "wb") as f:
            shutil.copyfileobj(audio.file, f)

        # Transcribe qilish
        result = model.transcribe(tmp_file_path, word_timestamps=True)

        # Word segmentlarini tayyorlash
        words = []
        for segment in result.get("segments", []):
            for w in segment.get("words", []):
                words.append({
                    "word": w["word"],
                    "start": round(w["start"], 3),
                    "end": round(w["end"], 3)
                })

        return {
            "filename": audio.filename,
            "text": result.get("text", ""),
            "segments": result.get("segments", []),
            "words": words
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription error: {str(e)}")

    finally:
        # Vaqtincha faylni o'chirish
        if os.path.exists(tmp_file_path):
            os.remove(tmp_file_path)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
