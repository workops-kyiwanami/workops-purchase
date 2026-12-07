# syntax=docker/dockerfile:1
# 購買 API の本番イメージ。puma と Solid Queue を同じコンテナで動かす（SOLID_QUEUE_IN_PUMA）。
FROM ruby:3.4-slim AS base
WORKDIR /rails
RUN apt-get update -qq \
    && apt-get install --no-install-recommends -y default-mysql-client libyaml-0-2 fonts-ipaexfont-gothic \
    && rm -rf /var/lib/apt/lists/*
ENV RAILS_ENV=production \
    BUNDLE_DEPLOYMENT=1 \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_WITHOUT="development:test"

FROM base AS build
RUN apt-get update -qq \
    && apt-get install --no-install-recommends -y build-essential default-libmysqlclient-dev libyaml-dev pkg-config git \
    && rm -rf /var/lib/apt/lists/*
COPY Gemfile Gemfile.lock ./
RUN bundle install && rm -rf ~/.bundle "${BUNDLE_PATH}"/ruby/*/cache
COPY . .
RUN bundle exec bootsnap precompile app/ lib/

FROM base
COPY --from=build "${BUNDLE_PATH}" "${BUNDLE_PATH}"
COPY --from=build /rails /rails
RUN groupadd --system --gid 1000 rails \
    && useradd rails --uid 1000 --gid 1000 --create-home --shell /bin/bash \
    && chown -R rails:rails db log storage tmp
USER 1000:1000
ENV SOLID_QUEUE_IN_PUMA=1
EXPOSE 3000
CMD ["bash", "-c", "bin/rails db:prepare && bin/rails server -b 0.0.0.0"]
