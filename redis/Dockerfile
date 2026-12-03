FROM redis:8
# Change the value to bust the apt cache layer and pick up new Debian fixes.
ARG APT_SNAPSHOT="2026-12-02"
RUN echo "apt snapshot: $APT_SNAPSHOT" \
 && apt-get update -qq \
 && apt-get upgrade -yqq \
 && rm -rf /var/lib/apt/lists/*
