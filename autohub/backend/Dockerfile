# Stage 1: Build the Spring Boot JAR
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B
COPY src src
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Run with memory tuned for Render's 512MB free tier
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-Xmx360m", "-Xms128m", "-XX:+UseContainerSupport", "-Dserver.port=${PORT:8080}", "-jar", "app.jar"]