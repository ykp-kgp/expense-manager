package expo.modules.pbkdf2

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class Pbkdf2Module : Module() {
  override fun definition() = ModuleDefinition {
    Name("Pbkdf2")

    AsyncFunction("derive") { password: String, salt: String, iterations: Int, bytes: Int ->
      val saltBytes = salt.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
      val spec = PBEKeySpec(password.toCharArray(), saltBytes, iterations, bytes * 8)
      SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
        .joinToString("") { "%02x".format(it) }
    }
  }
}
