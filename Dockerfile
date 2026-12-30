FROM node:22-alpine AS build
ARG VITE_LSP_ENABLED=false
ENV VITE_LSP_ENABLED=$VITE_LSP_ENABLED
ARG PROBLEMS_FRONTEND_REVISION=development
ENV PROBLEMS_FRONTEND_REVISION=$PROBLEMS_FRONTEND_REVISION
ENV VITE_FRONTEND_VERSION=$PROBLEMS_FRONTEND_REVISION
WORKDIR /app
COPY package*.json ./
COPY vendor ./vendor
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
ARG PROBLEMS_FRONTEND_REVISION=development
ENV PROBLEMS_API_UPSTREAM=api:8073
ENV NGINX_ENVSUBST_FILTER=PROBLEMS_
ENV PROBLEMS_SEARCH_DRY_RUN=on
LABEL org.opencontainers.image.revision=$PROBLEMS_FRONTEND_REVISION
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf '%s\n' "$PROBLEMS_FRONTEND_REVISION" | grep -Eq '^(development|[a-f0-9]{40})$' \
    && test -s /usr/share/nginx/html/index.html \
    && find /usr/share/nginx/html/assets -type f -name '*.js' -size +0c | grep -q . \
    && printf '%s\n' "$PROBLEMS_FRONTEND_REVISION" > /usr/share/nginx/html/release.txt \
    && chmod -R a+rX /usr/share/nginx/html
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/security-headers.conf /etc/nginx/snippets/problems-security-headers.conf
EXPOSE 80
