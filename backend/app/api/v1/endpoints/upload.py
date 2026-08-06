from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from app.api import deps
from app.models.user import User
from app.core.config import settings
import uuid
import os
import shutil
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Upload an image for a product"""
    try:
        # Validate file extension
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
            raise HTTPException(status_code=400, detail="Invalid file type. Only JPG, PNG, and WEBP allowed.")

        # Validate file content by checking magic bytes
        header = await file.read(12)
        await file.seek(0)  # Reset file position after reading header

        valid_magic = False
        if ext in [".jpg", ".jpeg"]:
            # JPEG starts with FF D8 FF
            valid_magic = header[:3] == b'\xff\xd8\xff'
        elif ext == ".png":
            # PNG starts with 89 50 4E 47 0D 0A 1A 0A
            valid_magic = header[:8] == b'\x89PNG\r\n\x1a\n'
        elif ext == ".webp":
            # WebP starts with RIFF....WEBP
            valid_magic = header[:4] == b'RIFF' and header[8:12] == b'WEBP'

        if not valid_magic:
            raise HTTPException(
                status_code=400,
                detail="File content does not match the declared file type. Upload rejected."
            )

        max_size_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        uploaded_bytes = 0

        # Generate unique filename
        filename = f"{uuid.uuid4()}{ext}"
        file_path = settings.UPLOAD_DIR / filename

        # Ensure upload directory exists
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

        # Write in chunks with size enforcement
        with open(file_path, "wb") as buffer:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                uploaded_bytes += len(chunk)
                if uploaded_bytes > max_size_bytes:
                    try:
                        os.remove(file_path)
                    except OSError:
                        pass
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"File too large. Max upload size is {settings.MAX_UPLOAD_SIZE_MB} MB.",
                    )
                buffer.write(chunk)

        # Return relative URL
        return {"image_url": f"/api/uploads/{filename}"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail="File upload failed")
