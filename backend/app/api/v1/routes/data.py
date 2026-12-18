"""Import (CSV), sample files and Export my data. The rules live in
app/services/importer.py and app/services/backup.py."""
from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response, StreamingResponse

from app.api import deps
from app.db.session import db_manager
from app.services import backup, importer
from app.utils.dates import today


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.get("/sample/{kind}")
async def sample_file(kind: str):
    return Response(
        importer.sample_csv(kind), media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{kind}-sample.csv"'},
    )


@router.post("/import/{kind}")
async def import_csv(kind: str, file: UploadFile = File(...)):
    return await importer.import_rows(db_manager.db, kind, await file.read())


@router.get("/backup-status")
async def backup_status():
    """When "Export my data" was last made, for the backup reminder."""
    return await backup.backup_status(db_manager.db)


@router.post("/backup-done")
async def backup_done():
    """The app saved or shared the export file: the backup counts from now."""
    await backup.mark_backup_done(db_manager.db)
    return await backup.backup_status(db_manager.db)


@router.get("/export")
async def export_all(record: bool = True):
    buf = await backup.export_zip(db_manager.db, record=record)
    return StreamingResponse(
        buf, media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="repairstock-data-{today()}.zip"'},
    )
