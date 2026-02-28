"""Export tutoring pack manifests to disk."""
from app.db.session import SessionLocal
from app.domains.compiler.models.compiler import TutoringPack
from app.domains.compiler.services.artifact_store import ArtifactStore


def main() -> None:
    store = ArtifactStore()
    with SessionLocal() as session:
        packs = session.query(TutoringPack).all()
        for pack in packs:
            refs = store.export_pack(pack.pack_id, pack.manifest_json)
            pack.artifact_refs = refs
        session.commit()


if __name__ == "__main__":
    main()
