package com.kiyam.service;

import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class MediaService {
  private final Path dir;

  public MediaService(@Value("${kiyam.upload-dir}") String uploadDir) throws IOException {
    this.dir = Path.of(uploadDir).toAbsolutePath();
    Files.createDirectories(dir);
  }

  /** Returns the public URL path, e.g. /uploads/abc.mp4 */
  public String save(MultipartFile f) throws IOException {
    String name = f.getOriginalFilename() == null ? "" : f.getOriginalFilename();
    int dot = name.lastIndexOf('.');
    String ext = dot >= 0 ? name.substring(dot).toLowerCase().replaceAll("[^.a-z0-9]", "") : "";
    String file = UUID.randomUUID() + ext;
    Files.copy(f.getInputStream(), dir.resolve(file));
    return "/uploads/" + file;
  }

  public void delete(String url) {
    if (url == null || !url.startsWith("/uploads/")) return;
    try { Files.deleteIfExists(dir.resolve(url.substring("/uploads/".length()))); } catch (Exception ignored) {}
  }
}
