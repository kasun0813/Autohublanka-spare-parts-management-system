package com.autohublanka.notification.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.autohublanka.user.entity.User;

/**
 * Sends emails over HTTPS via Brevo's API (works on Render's free tier where SMTP ports are blocked).
 * Uses spring.mail.username (MAIL_USERNAME) as the verified sender address and BREVO_API_KEY for auth.
 * While unconfigured, emails are logged to the console instead.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final String BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

    private final RestClient restClient;
    private final String username;
    private final String fromName;
    private final String brevoApiKey;

    public EmailService(@Value("${spring.mail.username:}") String username,
                        @Value("${app.mail.from-name:AutoHub Lanka}") String fromName,
                        @Value("${BREVO_API_KEY:}") String brevoApiKey) {
        this.restClient = RestClient.create();
        this.username = username == null ? "" : username.trim();
        this.fromName = fromName;
        this.brevoApiKey = brevoApiKey == null ? "" : brevoApiKey.trim();
    }

    /** The Gmail/sender account in spring.mail.username - emails are sent from it, and Contact Us messages are sent to it. */
    public String accountAddress() {
        return username;
    }

    public boolean isConfigured() {
        return !username.isEmpty() && !brevoApiKey.isEmpty();
    }

    /**
     * Sends one email (plain text + HTML) via Brevo HTTPS API. {@code replyTo} may be null.
     * @return false when email is not configured (the email was only written to the console)
     * @throws IllegalStateException when the email could not be sent
     */
    public boolean send(String to, String replyTo, String subject, String text, String html) {
        if (!isConfigured()) {
            log.warn("Email is not configured (MAIL_USERNAME / BREVO_API_KEY) - not sent.\nTo: {}\nSubject: {}\n{}", to, subject, text);
            return false;
        }
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("sender", Map.of("name", fromName, "email", username));
            payload.put("to", List.of(Map.of("email", to)));
            if (replyTo != null && !replyTo.isBlank()) {
                payload.put("replyTo", Map.of("email", replyTo.trim()));
            }
            payload.put("subject", subject);
            if (text != null && !text.isBlank()) {
                payload.put("textContent", text);
            }
            if (html != null && !html.isBlank()) {
                payload.put("htmlContent", html);
            }

            restClient.post()
                    .uri(BREVO_API_URL)
                    .header("api-key", brevoApiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();

            log.info("Email \"{}\" sent to {}", subject, to);
            return true;
        } catch (Exception ex) {
            log.error("Failed to send email \"{}\" to {}: {}", subject, to, ex.getMessage());
            throw new IllegalStateException("Could not send the email: " + ex.getMessage(), ex);
        }
    }

    public void sendPasswordResetCode(User user, String code, int validMinutes) {
        if (!isConfigured()) {
            log.warn("Email is not configured (MAIL_USERNAME / BREVO_API_KEY) - PASSWORD RESET CODE for {}: {}", user.getEmail(), code);
            return;
        }
        String text = "Hello " + user.getFirstName() + ",\n\n"
                + "Your AutoHub Lanka password reset code is: " + code + "\n\n"
                + "It is valid for " + validMinutes + " minutes. If you did not ask to reset your password, ignore this email - "
                + "your password stays the same.\n\nAutoHub Lanka";
        String html = layout("""
                <p>Hello %s,</p>
                <p>Use this code to reset your password:</p>
                <p style="font-size:32px;font-weight:bold;letter-spacing:8px;background:#f4f4f5;padding:14px 0;text-align:center;border-radius:8px">%s</p>
                <p>The code is valid for <b>%d minutes</b>.</p>
                <p style="color:#666;font-size:13px">If you did not ask to reset your password, ignore this email - your password stays the same.</p>
                """.formatted(escape(user.getFirstName()), code, validMinutes));
        send(user.getEmail(), null, "Your AutoHub Lanka password reset code: " + code, text, html);
    }

    /** The AutoHub header + footer around an email body. */
    public static String layout(String body) {
        return """
                <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;line-height:1.5">
                  <h2 style="margin:0 0 12px">AUTO<span style="color:#e3161f">HUB</span> Lanka</h2>
                  %s
                  <p style="color:#999;font-size:12px;margin-top:24px">AutoHub Lanka - genuine spare parts, delivered island-wide.</p>
                </div>
                """.formatted(body);
    }

    public static String escape(String value) {
        return value == null ? "" : value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("\n", "<br>");
    }
}