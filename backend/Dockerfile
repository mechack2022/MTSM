# syntax=docker/dockerfile:1

# ---- Build stage: compile the jar ----
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

COPY mvnw pom.xml ./
COPY .mvn .mvn
COPY src ./src
# The Maven cache is kept between builds (even failed ones), so a rebuild or a retry after a
# dropped download only fetches what is missing. Tests are not compiled here: they run in CI,
# so test-only libraries (Testcontainers etc.) are never downloaded into the image build.
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -Dmaven.test.skip=true \
 && cp target/*.jar app.jar

# ---- Run stage: JRE only, no build tools or sources ----
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build /app/app.jar app.jar
USER app

# Small-memory defaults (Render free/starter: 512 MB). Heap is a share of the container's
# memory; the serial collector uses the least memory. Override with JAVA_OPTS.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -Xss512k -XX:+ExitOnOutOfMemoryError"
# The app listens on $PORT when set (Render sets it), otherwise 8090.
EXPOSE 8090
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
