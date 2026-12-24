# draw.io 33+: upstream is already Debian trixie-slim + workerd (no Java/Tomcat),
# so we only apply Debian security updates on top. Upgrade = bump the tag.
# Note: upstream labels this image a test/evaluation version; production use is
# offered as a paid version. See https://github.com/jgraph/docker-drawio
FROM jgraph/drawio:33.0.8

USER root
RUN apt-get update -qq \
 && apt-get upgrade -y -qq \
 && rm -rf /var/lib/apt/lists/*
USER tomcat
