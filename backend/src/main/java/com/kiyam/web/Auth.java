package com.kiyam.web;

import org.springframework.security.core.Authentication;

final class Auth {
  private Auth() {}
  static Long me(Authentication a) { return (Long) a.getPrincipal(); }
}
