package com.powerinspection.robot;

import com.powerinspection.security.CurrentUser;
import com.powerinspection.user.Permission;
import com.powerinspection.user.PermissionService;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RobotPreviewController {
  private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
  private final PermissionService permissions;
  private final CurrentUser user;
  private final String robotId;
  private final String snapshotUrl;

  public RobotPreviewController(@Value("${app.robot.preview-robot-id:}") String robotId,
                                @Value("${app.robot.preview-url:}") String snapshotUrl, PermissionService permissions, CurrentUser user) {
    this.permissions = permissions;
    this.user = user;
    this.robotId = robotId;
    this.snapshotUrl = snapshotUrl;
  }

  @GetMapping("/api/v1/robots/{id}/preview")
  public ResponseEntity<byte[]> preview(@PathVariable String id) {
    permissions.require(user.get(), Permission.ROBOT_MANAGE);
    if (!id.equals(robotId) || snapshotUrl.isBlank()) return ResponseEntity.notFound().build();
    var request = HttpRequest.newBuilder(URI.create(snapshotUrl)).timeout(Duration.ofSeconds(3)).GET().build();
    try {
      var response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());
      if (response.statusCode() == 200 && response.headers().firstValue("Content-Type").orElse("").equals("image/jpeg")) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noStore())
            .header("X-Source-Stamp-Ns", response.headers().firstValue("X-Source-Stamp-Ns").orElse(""))
            .body(response.body());
      }
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (java.io.IOException e) {
      // The observer can be offline while the management platform is available.
    }
    return ResponseEntity.status(503).cacheControl(CacheControl.noStore()).build();
  }
}
