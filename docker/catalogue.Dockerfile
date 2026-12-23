FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /build
RUN npm install -g npm@12.2.3 --ignore-scripts --no-audit
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit
COPY . .
RUN npm run build:catalogue -- --config docker/catalogue.config.js && mkdir /data

FROM scratch AS node
COPY --from=build /lib/ld-musl-*.so.1 /lib/
COPY --from=build /usr/lib/libatomic.so.* /usr/lib/libstdc++.so.* /usr/lib/libgcc_s.so.* /usr/lib/
COPY --from=build /usr/local/bin/node /node
USER 10001:10001

FROM node AS proxy
COPY scripts/tapProxy.js /proxy.js
ENTRYPOINT ["/node", "/proxy.js"]

FROM node AS catalogue
COPY --from=build /build/dist/ /app/
COPY --from=build --chown=10001:10001 /data /data
ENTRYPOINT ["/node", "/app/catalogue.js"]
