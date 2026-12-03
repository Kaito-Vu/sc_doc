FROM python:3.12-slim
# Change the value to bust the apt cache layer and pick up new Debian fixes.
ARG APT_SNAPSHOT="2026-12-02"
# OCR for scanned PDFs: ocrmypdf + tesseract (Vietnamese + English) + ghostscript.
RUN echo "apt snapshot: $APT_SNAPSHOT" \
  && apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-vie tesseract-ocr-eng ghostscript \
  && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir --upgrade pip setuptools \
  && pip install --no-cache-dir "markitdown[pdf]" ocrmypdf
COPY server.py /app/server.py
ENV HOME=/tmp
USER nobody
EXPOSE 8000
CMD ["python", "/app/server.py"]
