from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import base64, tempfile
import whisper
import uvicorn
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI()
model = whisper.load_model("base")  # small/medium/large

class AudioRequest(BaseModel):
    audio: str

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.post("/transcribe")
async def transcribe(req: AudioRequest):
    try:
        audio_bytes = base64.b64decode(req.audio)
        with tempfile.NamedTemporaryFile(suffix=".webm") as tmp:
            tmp.write(audio_bytes)
            tmp.flush()
            result = model.transcribe(tmp.name)
        return {"text": result["text"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__=="__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
