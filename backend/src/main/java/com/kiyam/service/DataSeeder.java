package com.kiyam.service;

import com.kiyam.model.*;
import com.kiyam.repo.*;
import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Dev-only sample data so the app has something to show. Seed password for every user: password123 */
@Component
public class DataSeeder implements CommandLineRunner {
  private final UserRepository users; private final PostRepository posts; private final PasswordEncoder encoder;
  public DataSeeder(UserRepository users, PostRepository posts, PasswordEncoder encoder) { this.users = users; this.posts = posts; this.encoder = encoder; }

  @Override
  public void run(String... args) {
    if (users.count() > 0) return;
    String[][] seed = {
      {"amel", "Amel Ben Salah", "Photographer in Tunis. Chasing light.", "Golden hour over Sidi Bou Said never gets old."},
      {"sami", "Sami Trabelsi", "Coffee, code, and long walks.", "Shipped a feature today. Celebrating with a second coffee."},
      {"lina", "Lina Haddad", "Cooking Mediterranean food, one pot at a time.", "Brik à l'œuf, the right way: crisp outside, runny inside."},
      {"karim", "Karim Jebali", "Football and film.", "What a match last night!"},
      {"nour", "Nour Mansouri", "Learning Arabic calligraphy.", "قيام: to rise, to stand. My word for the year."}
    };
    SecureRandom rnd = new SecureRandom();
    for (String[] s : seed) {
      User u = new User();
      u.username = s[0]; u.email = s[0] + "@kiyam.app"; u.passwordHash = encoder.encode("password123");
      u.displayName = s[1]; u.bio = s[2];
      byte[] k = new byte[32]; rnd.nextBytes(k); u.publicKey = Base64.getEncoder().encodeToString(k); // placeholder: seeded users have no device key
      users.save(u);
      Post p = new Post(); p.authorId = u.id; p.text = s[3]; posts.save(p);
    }
  }
}
