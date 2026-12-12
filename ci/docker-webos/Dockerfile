FROM ubuntu:24.04
ARG RUNNER_VERSION
ARG RUNNER_SHA256
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl git jq python3 shellcheck make gcc g++ \
    libicu74 libssl3t64 zlib1g libkrb5-3 liblttng-ust1t64 libcurl4t64 \
    libunwind8 tar gzip unzip xz-utils && rm -rf /var/lib/apt/lists/*
RUN groupadd --gid 10001 runner && useradd --uid 10001 --gid 10001 --create-home runner
WORKDIR /home/runner/actions-runner
RUN printf '%s\n' "$RUNNER_VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' && \
    printf '%s\n' "$RUNNER_SHA256" | grep -Eq '^[a-fA-F0-9]{64}$' && \
    curl -fsSL --retry 3 "https://github.com/actions/runner/releases/download/v${RUNNER_VERSION}/actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz" -o /tmp/runner.tgz && \
    printf '%s  %s\n' "$RUNNER_SHA256" /tmp/runner.tgz | sha256sum -c - && \
    tar -xzf /tmp/runner.tgz && rm /tmp/runner.tgz && chown -R runner:runner /home/runner
COPY entrypoint.sh /usr/local/bin/webos-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/webos-entrypoint && \
    bash -n /usr/local/bin/webos-entrypoint && \
    chmod 0755 /usr/local/bin/webos-entrypoint
USER 10001:10001
ENTRYPOINT ["/usr/local/bin/webos-entrypoint"]
CMD ["selftest"]
