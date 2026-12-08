"""
Đẩy backend lên Hugging Face Space (Docker).

    backend/.venv/Scripts/python deploy/hf-space/push.py <ten-tai-khoan>/mangalens

Cần đăng nhập trước: `hf auth login` (token quyền Write). Script gom Dockerfile + README.md của thư
mục này với backend/app + backend/requirements.txt vào một thư mục tạm rồi tải lên Space (tạo Space
nếu chưa có). KHÔNG bao giờ tải backend/.env: key đặt bằng Secrets trong trang Settings của Space.
Chỉ in ASCII (console cp950).
"""

import shutil
import sys
import tempfile
from pathlib import Path

from huggingface_hub import HfApi

HERE = Path(__file__).resolve().parent
BACKEND = HERE.parents[1] / "backend"


def stage(target: Path) -> None:
    shutil.copy(HERE / "Dockerfile", target / "Dockerfile")
    shutil.copy(HERE / "README.md", target / "README.md")
    shutil.copy(BACKEND / "requirements.txt", target / "requirements.txt")
    shutil.copytree(BACKEND / "app", target / "app", ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".env*"))
    leaked = [path for path in target.rglob("*") if path.name.startswith(".env")]
    if leaked:
        raise SystemExit(f"refusing to upload env files: {leaked}")


def main() -> None:
    if len(sys.argv) != 2 or "/" not in sys.argv[1]:
        raise SystemExit("usage: push.py <hf-username>/<space-name>")
    repo_id = sys.argv[1]
    api = HfApi()
    print(f"logged in as {api.whoami()['name']}")
    api.create_repo(repo_id, repo_type="space", space_sdk="docker", exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        stage(Path(tmp))
        api.upload_folder(
            repo_id=repo_id,
            repo_type="space",
            folder_path=tmp,
            delete_patterns=["app/**"],  # xoá file cũ đã bỏ khỏi backend/app
            commit_message="Deploy MangaLens backend",
        )
    owner, name = repo_id.split("/")
    print(f"uploaded. build log: https://huggingface.co/spaces/{repo_id}")
    print(f"backend url (after build): https://{owner.lower()}-{name.lower().replace('_', '-')}.hf.space")


if __name__ == "__main__":
    main()
