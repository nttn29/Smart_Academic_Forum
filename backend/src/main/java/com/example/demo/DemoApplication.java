package com.example.demo;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class DemoApplication {

	public static void main(String[] args) {
		loadDotEnv();
		com.example.demo.diagnostics.SqlServerBootstrap.ensureDatabaseExists();
		SpringApplication.run(DemoApplication.class, args);
	}

	private static void loadDotEnv() {
		Path[] potentialEnvFiles = new Path[]{
				Path.of(".env"),
				Path.of("../.env")
		};
		for (Path path : potentialEnvFiles) {
			if (Files.exists(path)) {
				try {
					List<String> lines = Files.readAllLines(path);
					for (String line : lines) {
						String trimmed = line.trim();
						if (trimmed.isEmpty() || trimmed.startsWith("#") || !trimmed.contains("=")) {
							continue;
						}
						int separator = trimmed.indexOf('=');
						String key = trimmed.substring(0, separator).trim();
						String value = trimmed.substring(separator + 1).trim();

						if ("DB_URL".equals(key) && value.contains("host.docker.internal")) {
							try {
								java.net.InetAddress.getByName("host.docker.internal");
							} catch (java.net.UnknownHostException e) {
								value = value.replace("host.docker.internal", "127.0.0.1");
							}
						}

						if (System.getProperty(key) == null && System.getenv(key) == null) {
							System.setProperty(key, value);
						}
					}
				} catch (IOException ignored) {}
				break;
			}
		}
	}
}
