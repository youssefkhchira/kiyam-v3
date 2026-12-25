package com.kiyam.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
  private final SecretKey key;
  private final long ttlMillis;

  public JwtService(@Value("${kiyam.jwt.secret}") String secret, @Value("${kiyam.jwt.ttl-hours}") long hours) {
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    this.ttlMillis = hours * 3_600_000L;
  }

  public String create(Long userId) {
    return Jwts.builder().subject(String.valueOf(userId)).issuedAt(new Date())
        .expiration(new Date(System.currentTimeMillis() + ttlMillis)).signWith(key).compact();
  }

  public Long parse(String token) {
    return Long.parseLong(Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getSubject());
  }
}
