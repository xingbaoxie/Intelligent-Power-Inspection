package com.powerinspection.record;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.powerinspection.common.ApiException;
import com.powerinspection.common.ApiResponse;
import com.powerinspection.detection.RobotInspectionImageRepository;
import com.powerinspection.security.CurrentUser;
import com.powerinspection.task.RobotExecutionEventRepository;
import com.powerinspection.task.TaskExecutionRepository;
import com.powerinspection.user.Permission;
import com.powerinspection.user.PermissionService;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/records/executions")
public class ExecutionReportController {
  public record Row(String time, String type, String checkpoint, String result, String evidence) {}
  public record Report(String executionId, String revisionId, String status, String reason, List<Row> rows) {}
  private final TaskExecutionRepository executions;
  private final RobotExecutionEventRepository events;
  private final RobotInspectionImageRepository images;
  private final ObjectMapper mapper;
  private final PermissionService permissions;
  private final CurrentUser currentUser;

  public ExecutionReportController(TaskExecutionRepository executions, RobotExecutionEventRepository events,
      RobotInspectionImageRepository images, ObjectMapper mapper, PermissionService permissions, CurrentUser currentUser) {
    this.executions = executions;
    this.events = events;
    this.images = images;
    this.mapper = mapper;
    this.permissions = permissions;
    this.currentUser = currentUser;
  }

  private Report read(String id) {
    var execution = executions.findByExecutionId(id).orElseThrow(() -> ApiException.notFound("执行记录不存在"));
    List<Row> rows = new ArrayList<>();
    for (var event : events.findByExecutionIdOrderBySequenceAsc(id)) {
      JsonNode details;
      try { details = mapper.readTree(event.getPayloadSummary()); }
      catch (Exception ignored) { details = null; }
      String point = details == null ? "" : details.path("target_id").asText("");
      rows.add(new Row(event.getOccurredAt(), event.getEventType(), point,
          event.getErrorMessage() == null ? event.getProcessingResult() : event.getErrorMessage(), event.getEventId()));
    }
    for (var image : images.findByExecutionIdOrderByCapturedAtAsc(id)) {
      rows.add(new Row(image.getCapturedAt(), "inspection_image", image.getCheckpointId(), image.getStatus(), image.getId()));
    }
    return new Report(id, execution.getRouteRevisionId(), execution.getStatus(), execution.getLastErrorMessage(), rows);
  }

  @GetMapping("/{id}")
  public ApiResponse<Report> report(@PathVariable String id) {
    permissions.require(currentUser.get(), Permission.TASK_VIEW);
    return ApiResponse.ok(read(id));
  }

  @GetMapping("/{id}/export")
  public ResponseEntity<String> export(@PathVariable String id) {
    permissions.require(currentUser.get(), Permission.RECORD_EXPORT);
    Report report = read(id);
    var csv = new StringBuilder("executionId,routeRevisionId,status,reason,time,type,checkpoint,result,evidence\r\n");
    var rows = report.rows().isEmpty() ? List.of(new Row("", "", "", "", "")) : report.rows();
    for (var row : rows) {
      var fields = java.util.stream.Stream.of(id, report.revisionId(), report.status(), report.reason(),
          row.time(), row.type(), row.checkpoint(), row.result(), row.evidence());
      csv.append(fields.map(ExecutionReportController::csvField).collect(java.util.stream.Collectors.joining(","))).append("\r\n");
    }
    return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
        .header("Content-Disposition", "attachment; filename=execution.csv").body(csv.toString());
  }

  private static String csvField(String value) {
    String text = value == null ? "" : value;
    if (text.stripLeading().matches("(?s)^[=+@-].*")) text = "'" + text;
    return "\"" + text.replace("\"", "\"\"") + "\"";
  }
}
