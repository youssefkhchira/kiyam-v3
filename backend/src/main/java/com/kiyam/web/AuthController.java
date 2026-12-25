package com.kiyam.web;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.User;
import com.kiyam.repo.UserRepository;
import com.kiyam.security.JwtService;
import com.kiyam.service.Mapper;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/auth")
public class AuthController {
  private final UserRepository users; private final PasswordEncoder encoder; private final JwtService jwt; private final Mapper mapper;

  public AuthController(UserRepository users, PasswordEncoder encoder, JwtService jwt, Mapper mapper) {
    this.users = users; this.encoder = encoder; this.jwt = jwt; this.mapper = mapper;
  }

  @PostMapping("/register")
  public AuthRes register(@Valid @RequestBody RegisterReq r) {
    String username = r.username().trim().toLowerCase();
    String email = r.email().trim().toLowerCase();
    if (!username.matches("[a-z0-9_.]{3,30}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username: 3-30 letters, numbers, . or _");
    if (users.existsByUsername(username)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken");
    if (users.existsByEmail(email)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
    User u = new User();
    u.username = username; u.email = email; u.passwordHash = encoder.encode(r.password());
    u.displayName = (r.displayName() == null || r.displayName().isBlank()) ? username : r.displayName().trim();
    u.lang = r.lang() == null ? "en" : r.lang();
    users.save(u);
    return new AuthRes(jwt.create(u.id), mapper.userDto(u, u.id));
  }

  @PostMapping("/login")
  public AuthRes login(@Valid @RequestBody LoginReq r) {
    String l = r.login().trim().toLowerCase();
    User u = users.findByUsername(l).or(() -> users.findByEmail(l))
        .filter(x -> encoder.matches(r.password(), x.passwordHash))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong username or password"));
    return new AuthRes(jwt.create(u.id), mapper.userDto(u, u.id));
  }
}
