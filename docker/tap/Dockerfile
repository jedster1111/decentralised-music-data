FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS build
RUN apk add --no-cache build-base
WORKDIR /src
ADD --checksum=sha256:3404a89e2ceb2b3196ec05ab05da2291ed198b1d5b6f09a103a0d1f0f5bb039c https://codeload.github.com/bluesky-social/indigo/tar.gz/4f47add43060c27e8a37d9d76482ecddf001fcd8 /src.tar.gz
RUN tar -xzf /src.tar.gz --strip-components=1
# Keep the Tap code and wire protocol while patching vulnerable dependencies.
RUN --mount=type=cache,target=/go/pkg/mod go get \
    golang.org/x/net@v0.65.0 golang.org/x/crypto@v0.62.0 golang.org/x/text@v0.45.0 golang.org/x/sys@v0.51.0 \
    github.com/labstack/echo/v4@v4.16.6 github.com/jackc/pgx/v5@v5.13.0 \
    github.com/ipld/go-ipld-prime@v0.24.0 github.com/gorilla/websocket@v1.5.3 \
    github.com/hashicorp/go-retryablehttp@v0.7.8
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    go build -mod=readonly -trimpath -tags timetzdata,netgo -ldflags '-linkmode external -extldflags "-static"' -o /tap ./cmd/tap
RUN mkdir /data

FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /tap /tap
COPY --from=build --chown=10001:10001 /data /data
USER 10001:10001
WORKDIR /data
ENTRYPOINT ["/tap", "run"]
