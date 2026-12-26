import hashlib
import logging
import os
from threading import RLock
from uuid import UUID

from sqlalchemy import func, or_, select

from backend.config import UPLOAD_DIR
from backend.models.document import ArtifactCleanup, Document
from backend.services.vectordb_service import get_collection

logger = logging.getLogger(__name__)
# The local app runs one API worker. Serialize writes spanning SQLite, disk and Chroma.
storage_lock = RLock()


def upload_path(uid):
    return UPLOAD_DIR / f"{UUID(uid)}.pdf"


def legacy_path(filename):
    """Find a PDF that an earlier version stored under its original filename."""
    path = (UPLOAD_DIR / filename).resolve()
    # Unlike Path.is_file and unlink, isfile accepts names the system cannot store, such as "a?.pdf" on Windows.
    return path if path.parent == UPLOAD_DIR and os.path.isfile(path) else None


def legacy_in_use(path, db):
    """Check whether another document still relies on this file, including one stored under its own ID."""
    return db.scalar(select(Document.id).where(or_(
        func.lower(Document.filename) == func.lower(path.name),
        Document.document_uid == path.stem.lower(),
    )).limit(1)) is not None


def existing_pdf(document):
    path = upload_path(document.document_uid)
    if path.is_file():
        return path
    legacy = legacy_path(document.filename)
    if legacy:
        with legacy.open("rb") as file:
            if hashlib.file_digest(file, "sha256").hexdigest() == document.file_hash:
                return legacy
    return None


def stage_artifact_cleanup(documents, db):
    db.add_all([
        ArtifactCleanup(document_uid=document.document_uid, filename=document.filename)
        for document in documents
    ])


def retry_artifact_cleanup(db):
    for item in db.query(ArtifactCleanup).all():
        uid = item.document_uid
        paths = [upload_path(uid)]
        legacy = legacy_path(item.filename)
        if legacy and not legacy_in_use(legacy, db):
            paths.append(legacy)
        try:
            for path in paths:
                path.unlink(missing_ok=True)
            get_collection().delete(where={"document_uid": uid})
        except Exception:
            logger.exception("Artifact cleanup will be retried for %s", uid)
        else:
            db.delete(item)
    db.commit()
