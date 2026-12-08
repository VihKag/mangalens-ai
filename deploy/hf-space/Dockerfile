# MangaLens backend trên Hugging Face Spaces (Docker, CPU miễn phí).
# Build context = thư mục do deploy/hf-space/push.py gom lại: Dockerfile, README.md, requirements.txt, app/.
FROM python:3.12-slim

# OpenCV (kéo theo bởi PaddleOCR) cần libGL + glib; Paddle cần OpenMP.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Spaces chạy container bằng user uid 1000.
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True
WORKDIR /home/user/app

COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

COPY --chown=user app ./app

# Tải sẵn model OCR (~230 MB) lúc build → lần dịch đầu sau khi Space thức dậy không phải chờ tải.
RUN python -c "from app.ocr.paddle_engine import PaddleOcrEngine as E; e = E(); [e.warm_up(l) for l in ('ja', 'ko', 'en')]"

# Nghe mọi địa chỉ ở cổng 7860 (cổng Spaces mặc định). Host mở ra ngoài → backend BẮT BUỘC
# có secret MANGALENS_ACCESS_TOKEN (≥ 16 ký tự), thiếu là từ chối khởi động (app/security.py).
ENV MANGALENS_HOST=0.0.0.0 \
    MANGALENS_PORT=7860 \
    MANGALENS_ALLOWED_HOSTS=*
EXPOSE 7860
CMD ["python", "-m", "app"]
