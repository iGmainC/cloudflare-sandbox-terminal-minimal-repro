FROM docker.io/cloudflare/sandbox:0.10.2

# 本地开发需要显式暴露端口，Sandbox 控制面使用 3000。
EXPOSE 3000
