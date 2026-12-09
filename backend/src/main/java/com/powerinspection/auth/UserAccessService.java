package com.powerinspection.auth;

import com.powerinspection.auth.AuthDtos.MeResponse;
import com.powerinspection.robot.RobotProperties;
import com.powerinspection.user.PermissionService;
import com.powerinspection.user.UserDto;
import com.powerinspection.user.UserEntity;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class UserAccessService {
  private final PermissionService permissionService;
  private final RobotProperties robotProperties;

  public UserAccessService(
    PermissionService permissionService,
    RobotProperties robotProperties
  ) {
    this.permissionService = permissionService;
    this.robotProperties = robotProperties;
  }

  public MeResponse me(UserEntity user) {
    return new MeResponse(
      UserDto.from(user),
      permissionService.permissionValuesFor(user.getRole()),
      Map.of(),
      features()
    );
  }

  private Map<String, Object> features() {
    Map<String, Object> features = new LinkedHashMap<>();
    features.put("robotRegistration", robotProperties.isAllowRegistration());
    features.put("agentEnabled", true);
    return features;
  }
}
