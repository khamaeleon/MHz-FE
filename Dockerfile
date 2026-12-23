# 메가헤르츠 웹 버전: Expo 웹 빌드(정적 파일) → nginx 로 서비스
# docker compose up -d --build  (docker-compose.yml)

# 1) 빌드
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
# postinstall(track-player 수정)이 npm ci 중에 돌기 때문에 먼저 넣는다
COPY scripts/fix-track-player.mjs scripts/
RUN npm ci --no-audit --no-fund

COPY . .
# API 주소는 빌드할 때 번들에 들어간다(기본은 커밋된 .env 의 값). 바꾸려면 docker-compose.yml 의 build.args
ARG EXPO_PUBLIC_API_URL
ENV EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL}
RUN CI=1 npx expo export -p web --output-dir /app/web-dist

# 2) 서비스
FROM nginx:1.27-alpine
COPY deploy/nginx-web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web-dist /usr/share/nginx/html
# 회사 페이지 https://m6media.adpilot.co.kr
COPY sites/m6media /usr/share/nginx/m6media
EXPOSE 80
