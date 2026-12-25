package com.kiyam.web;

import com.kiyam.service.MediaService;
import java.io.IOException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/media")
public class MediaController {
  private final MediaService media;
  public MediaController(MediaService media) { this.media = media; }

  @PostMapping
  public Map<String, String> upload(@RequestParam("file") MultipartFile file) throws IOException {
    String ct = file.getContentType() == null ? "" : file.getContentType();
    if (!ct.startsWith("image/") && !ct.startsWith("video/")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only images and videos are allowed");
    return Map.of("url", media.save(file), "type", ct.startsWith("video/") ? "VIDEO" : "IMAGE");
  }
}
