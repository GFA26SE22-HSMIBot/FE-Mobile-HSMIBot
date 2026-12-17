import type { RoutePlan } from '../../services/runtimeClient';

export const ACTION_LABELS: Record<string, { vi: string; en: string }> = {
  MOVE_TO_POINT: { vi: 'Di chuyển tới điểm', en: 'Move to point' },
  PATROL_ZONE: { vi: 'Tuần tra khu vực', en: 'Patrol zone' },
  PATROL_ENDPOINT_GROUP: { vi: 'Tuần tra theo nhóm điểm', en: 'Patrol checkpoints' },
  RETURN_HOME: { vi: 'Quay về trạm sạc', en: 'Return to dock' },
  DOCK: { vi: 'Quay về trạm sạc', en: 'Return to dock' },
  WAIT: { vi: 'Chờ tại chỗ', en: 'Wait' },
  DELAY: { vi: 'Tạm dừng', en: 'Pause' },
  SPEAK: { vi: 'Phát giọng nói', en: 'Speak message' },
  PLAY_AUDIO: { vi: 'Phát âm thanh', en: 'Play audio' },
  READ_ENVIRONMENT: { vi: 'Kiểm tra không khí & nhiệt độ', en: 'Check home environment' },
  CHECK_IF: { vi: 'Kiểm tra điều kiện', en: 'Check condition' },
  CAPTURE_MEDIA: { vi: 'Chụp ảnh', en: 'Take photo' },
  PERSON_DETECTION: { vi: 'Nhận diện người', en: 'Person detection' },
  ANALYZE_VISION: { vi: 'Quan sát an toàn quanh nhà', en: 'Visual safety check' },
  PUSH_ALERT: { vi: 'Gửi cảnh báo', en: 'Send alert' },
  TRIGGER_ALERT: { vi: 'Gửi cảnh báo', en: 'Trigger alert' },
  LOG_EVENT: { vi: 'Ghi nhận sự kiện', en: 'Record event' },
  RECEIVE_COMMAND: { vi: 'Nhận yêu cầu từ người dùng', en: 'Receive command' },
};

export const MISSION_STATUS_LABELS: Record<string, { vi: string; en: string; bg: string; fg: string }> = {
  QUEUED: { vi: 'Đang chờ', en: 'Queued', bg: '#FEF3C7', fg: '#B45309' },
  PENDING: { vi: 'Đang chờ', en: 'Pending', bg: '#FEF3C7', fg: '#B45309' },
  RUNNING: { vi: 'Đang chạy', en: 'Running', bg: '#DBEAFE', fg: '#1D4ED8' },
  IN_PROGRESS: { vi: 'Đang chạy', en: 'In progress', bg: '#DBEAFE', fg: '#1D4ED8' },
  SUCCEEDED: { vi: 'Hoàn thành', en: 'Completed', bg: '#DCFCE7', fg: '#15803D' },
  COMPLETED: { vi: 'Hoàn thành', en: 'Completed', bg: '#DCFCE7', fg: '#15803D' },
  FAILED: { vi: 'Chưa hoàn tất', en: 'Incomplete', bg: '#FEE2E2', fg: '#DC2626' },
  CANCELED: { vi: 'Đã dừng', en: 'Stopped', bg: '#F1F5F9', fg: '#64748B' },
  CANCELLED: { vi: 'Đã dừng', en: 'Stopped', bg: '#F1F5F9', fg: '#64748B' },
  ABORTED: { vi: 'Đã dừng', en: 'Stopped', bg: '#F1F5F9', fg: '#64748B' },
  CANCEL_REQUESTED: { vi: 'Đang dừng...', en: 'Stopping...', bg: '#FFEDD5', fg: '#C2410C' },
  RECONCILING: { vi: 'Đang cập nhật', en: 'Updating', bg: '#EDE9FE', fg: '#6D28D9' },
  PLANNED: { vi: 'Chờ đi tới', en: 'Planned', bg: '#F1F5F9', fg: '#475569' },
  REACHED: { vi: 'Đã tới', en: 'Reached', bg: '#DCFCE7', fg: '#15803D' },
  ACTIVE: { vi: 'Đang di chuyển tới', en: 'En route', bg: '#DBEAFE', fg: '#1D4ED8' },
  SKIPPED: { vi: 'Đã bỏ qua', en: 'Skipped', bg: '#F1F5F9', fg: '#64748B' },
  BLOCKED: { vi: 'Bị chặn lối', en: 'Blocked', bg: '#FEE2E2', fg: '#DC2626' },
};

const POLICY_RULE_LABELS: Record<string, { vi: string; en: string }> = {
  SPEED_LIMIT: { vi: 'Giảm tốc độ', en: 'Slow zone' },
  FREE_SPEED: { vi: 'Tốc độ bình thường', en: 'Normal speed' },
  KEEP_OUT: { vi: 'Vùng cấm vào', en: 'No-go zone' },
};

const STEP_CONFIG_KEY_LABELS: Record<string, { vi: string; en: string }> = {
  endpointName: { vi: 'Điểm đến', en: 'Destination' },
  endpointKey: { vi: 'Điểm đến', en: 'Destination' },
  zoneName: { vi: 'Khu vực', en: 'Area' },
  zoneKey: { vi: 'Khu vực', en: 'Area' },
  timeoutSeconds: { vi: 'Thời gian tối đa', en: 'Time limit' },
  durationSeconds: { vi: 'Thời lượng', en: 'Duration' },
  waitSeconds: { vi: 'Thời gian chờ', en: 'Wait time' },
  seconds: { vi: 'Thời gian', en: 'Duration' },
  dwellSeconds: { vi: 'Thời gian dừng lại', en: 'Pause time' },
  returnToStart: { vi: 'Quay về điểm đầu', en: 'Return to start' },
  message: { vi: 'Nội dung', en: 'Message' },
  text: { vi: 'Nội dung', en: 'Message' },
  mode: { vi: 'Chế độ', en: 'Mode' },
  repeat: { vi: 'Lặp lại', en: 'Repeat' },
  loops: { vi: 'Số vòng', en: 'Loops' },
};

const MODE_LABELS: Record<string, { vi: string; en: string }> = {
  SNAPSHOT: { vi: 'Chụp ảnh', en: 'Photo' },
  VIDEO: { vi: 'Ảnh', en: 'Photo' },
  IMAGE: { vi: 'Chụp ảnh', en: 'Photo' },
  TTS: { vi: 'Phát giọng nói', en: 'Voice message' },
  AUDIO: { vi: 'Phát âm thanh', en: 'Audio clip' },
  MANUAL: { vi: 'Thủ công', en: 'Manual' },
  AUTO: { vi: 'Tự động', en: 'Automatic' },
  ZIGZAG: { vi: 'Đi dích dắc', en: 'Zigzag' },
  PERIMETER: { vi: 'Đi quanh khu vực', en: 'Perimeter' },
};

const ERROR_MESSAGES_VI: Record<string, string> = {
  ROBOT_MAP_UNAVAILABLE: 'Robot chưa tải được sơ đồ nhà hoặc sơ đồ chưa sẵn sàng.',
  ROBOT_CONFIGURATION_NOT_APPLIED: 'Robot chưa cập nhật xong cài đặt của ngôi nhà. Vui lòng thử lại sau ít giây.',
  WORKFLOW_ACTION_NOT_EXECUTABLE: 'Quy trình này có thao tác chưa được Robot hỗ trợ.',
  WORKFLOW_ACTION_RETIRED: 'Thao tác này đã được thay thế. Vui lòng cập nhật lại quy trình trên trang Web.',
  WORKFLOW_NOT_ACTIVE: 'Quy trình đang tạm tắt. Vui lòng bật hoạt động trên trang Web trước khi chạy.',
  WORKFLOW_STATIC_CONFIG_INVALID: 'Thông tin một số bước trong quy trình chưa hợp lệ. Vui lòng kiểm tra lại trên trang Web.',
  CONFIG_SYNC_IN_PROGRESS: 'Robot đang cập nhật cài đặt mới. Vui lòng đợi vài giây rồi thử lại.',
  CONFIG_SYNC_CONFLICT: 'Robot đang xử lý một cập nhật khác. Vui lòng đợi hoàn tất rồi thử lại.',
  CONFIG_SYNC_UNAVAILABLE: 'Kết nối đồng bộ với Robot chưa sẵn sàng. Vui lòng thử lại sau.',
  NAVIGATION_DISABLED: 'Chế độ tự di chuyển của Robot đang tắt hoặc hết thời gian cho phép.',
  NAVIGATION_TIMEOUT_UNSUPPORTED: 'Thời gian di chuyển cho mỗi điểm đang vượt mức hỗ trợ của Robot.',
  ROBOT_EXECUTION_UNAVAILABLE: 'Không thể kết nối tới Robot lúc này. Vui lòng kiểm tra nguồn và Wi-Fi của Robot.',
  ROBOT_OPERATION_UNAVAILABLE: 'Kết nối điều khiển Robot đang tạm gián đoạn. Vui lòng thử lại sau.',
  WORKFLOW_ENDPOINT_NOT_FOUND: 'Một điểm đến trong quy trình chưa sẵn sàng trên bản đồ hiện tại. Vui lòng kiểm tra lại quy trình trên trang Web.',
  MAP_MISMATCH: 'Bản đồ đang chọn không khớp với bản đồ chính của ngôi nhà.',
  MAP_ROTATION_UNSUPPORTED: 'Bản đồ này chưa hỗ trợ chọn điểm trực tiếp.',
  GOAL_OUT_OF_MAP: 'Vị trí đã chọn nằm ngoài phạm vi bản đồ nhà.',
  COORDINATE_OUT_OF_BOUNDS: 'Vị trí đã chọn nằm ngoài phạm vi bản đồ nhà.',
  GOAL_IN_KEEP_OUT_ZONE: 'Vị trí đã chọn nằm trong vùng cấm vào. Vui lòng chọn điểm khác.',
  TARGET_IN_KEEP_OUT: 'Một điểm đến nằm trong vùng cấm vào. Vui lòng kiểm tra lại trên trang Web.',
  TELEOP_ACTIVE: 'Robot đang được lái thủ công. Hãy dừng lái tay trước khi bắt đầu chuyến tuần tra.',
  AUTO_MAPPING_ACTIVE: 'Robot đang quét bản đồ mới; điều khiển tay tạm khóa.',
  DRIVE_MODE_INVALID: 'Chế độ quét bản đồ chưa hợp lệ.',
  DIRECT_GOAL_NOT_FOUND: 'Chưa có điểm đến nào được chọn cho Robot.',
  MISSION_PAUSE_UNSUPPORTED: 'Hiện chưa hỗ trợ tạm dừng giữa chừng. Bạn có thể dừng hẳn chuyến tuần tra.',
  MISSION_QUEUE_BLOCKED: 'Đang có chuyến tuần tra khác chờ phía trước. Vui lòng đợi hoàn tất.',
  ROBOT_BUSY: 'Robot đang bận thực hiện tác vụ khác. Vui lòng đợi xong rồi thử lại.',
  NAVIGATION_EXECUTION_TIMEOUT: 'Robot mất quá lâu để tới điểm hẹn nên đã tự dừng lại cho an toàn.',
  NAV2_EXECUTION_FAILED: 'Robot không thể đi tới điểm hẹn (có thể bị vướng đồ đạc hoặc lối đi bị chặn).',
  CANCELED_BY_BACKEND: 'Robot đã dừng chuyến tuần tra theo yêu cầu của bạn.',
  FULL_EXECUTION_BUSY_OR_FAULTED: 'Robot đang bận hoặc cần kiểm tra lại trước khi thực hiện bước này.',
  FULL_ADMISSION_FAILED: 'Robot chưa thể bắt đầu vì điều kiện di chuyển (vị trí hoặc bản đồ) chưa sẵn sàng.',
  COMMAND_ACK_DELIVERY_UNCERTAIN: 'Chưa nhận được phản hồi xác nhận từ Robot. Vui lòng kiểm tra lại kết nối.',
  GATEWAY_RESTART_EXECUTION_UNCERTAIN: 'Robot vừa khởi động lại trong lúc làm việc nên hệ thống đang kiểm tra lại kết quả.',
  PREVIOUS_STEP_FAILED: 'Bước này không chạy vì bước trước đó chưa hoàn tất.',
  EXECUTION_TIMEOUT: 'Thao tác vượt quá thời gian cho phép nên đã tự dừng.',
  PATH_BLOCKED: 'Đường đi bị vật cản chặn nên Robot không thể tới nơi.',
  PATROL_ALL_BLOCKED: 'Các điểm trong khu vực đều đang bị chắn lối.',
  STUCK_NO_ESCAPE: 'Robot bị kẹt và chưa tự tìm được đường ra. Hãy kiểm tra xung quanh Robot.',
  PATROL_NAVIGATION_NOT_READY: 'Robot chưa sẵn sàng khởi hành (chưa xác định xong vị trí trên bản đồ nhà).',
  ROS_GRAPH_ISOLATION_LOST: 'Kết nối nội bộ trên Robot bị gián đoạn. Vui lòng thử khởi động lại Robot.',
  EXPIRED_ROS_RESULT: 'Phản hồi từ Robot bị trễ quá lâu nên hệ thống đã dừng bước này.',
  INVALID_ROS_RESULT: 'Dữ liệu phản hồi từ Robot chưa hợp lệ.',
  INVALID_ROS_SUCCESS: 'Dữ liệu xác nhận hoàn tất từ Robot chưa hợp lệ.',
  STALE_MQTT_CONNECTION: 'Kết nối mạng với Robot bị gián đoạn tạm thời.',
  GATEWAY_CLOSED: 'Kết nối điều khiển trên Robot bị ngắt trong lúc đang chạy.',
  EXECUTION_AUTHORITY_OR_CLOCK_LOST: 'Phiên làm việc trên Robot bị gián đoạn. Vui lòng thử lại.',
  EXPIRED_COMMAND_OR_CLOCK_JUMP: 'Yêu cầu đã hết hạn trước khi Robot kịp xử lý.',
  REQUEST_EXPIRED: 'Yêu cầu đã hết hạn trước khi Robot nhận được.',
  INVALID_OPERATION: 'Robot từ chối thao tác vì thông tin không hợp lệ.',
  GOAL_UNRESOLVED: 'Robot còn một lượt di chuyển trước đó chưa xong.',
  POSE_NOT_FREE: 'Vị trí đặt Robot đang chạm vật cản hoặc ngoài bản đồ.',
  START_POSE_SAVE_UNAVAILABLE: 'Chưa thể lưu điểm xuất phát cho Robot.',
  LOCALIZATION_EVIDENCE_MISSING: 'Robot chưa nhận đủ dữ liệu cảm biến để xác định vị trí trong nhà.',
  LOCALIZATION_UNCERTAIN: 'Robot vẫn đang xác định lại vị trí trong nhà. Vui lòng đợi vài giây rồi thử lại.',
  LOCALIZATION_TIMEOUT: 'Robot mất quá lâu để xác định vị trí.',
  LOCALIZATION_AMBIGUOUS: 'Có nhiều khu vực giống nhau nên Robot chưa chắc chắn vị trí hiện tại.',
  LOCALIZATION_MAP_MISMATCH: 'Bản đồ trên Robot chưa khớp với bản đồ của ngôi nhà.',
  LOCALIZATION_START_INVALID: 'Ngôi nhà chưa có điểm xuất phát hợp lệ trên bản đồ.',
  LOCALIZATION_SENSOR_UNAVAILABLE: 'Robot chưa nhận đủ tín hiệu xung quanh để xác định vị trí.',
  LOCALIZATION_EMERGENCY_ACTIVE: 'Robot đã tạm dừng vì phát hiện cảnh báo khẩn cấp.',
  LOCALIZATION_STOPPED: 'Robot đã dừng tìm vị trí theo yêu cầu.',
  AUTO_LOCALIZE_PUBLISHED: 'Robot đã tìm thấy vị trí trên bản đồ và đang ổn định lại.',
  AUTO_LOCALIZE_NO_MATCH: 'Robot chưa nhận ra vị trí hiện tại trên bản đồ nhà. Hãy kiểm tra xem Robot có đang ở đúng tầng/khu vực này không.',
  AUTO_LOCALIZE_AMBIGUOUS: 'Có nhiều khu vực trông giống nhau nên Robot chưa chắc chắn vị trí. Hãy di chuyển Robot ra chỗ thoáng hơn rồi thử lại.',
  AUTO_LOCALIZE_TIMEOUT: 'Robot tìm vị trí quá lâu. Vui lòng thử lại hoặc đặt lại vị trí trên trang Web.',
  SCAN_UNAVAILABLE: 'Robot chưa nhận được dữ liệu môi trường mới để tự xác định vị trí.',
  NAVIGATION_NOT_READY: 'Robot chưa sẵn sàng di chuyển. Vui lòng đợi ít giây rồi thử lại.',
  NOT_READY: 'Robot chưa sẵn sàng thực hiện thao tác này.',
  ROBOT_MODE_MAPPING: 'Robot đang ở chế độ quét bản đồ mới. Hãy hoàn tất quét bản đồ trước khi tuần tra.',
  ROBOT_MODE_NAVIGATION: 'Robot cần chuyển sang chế độ quét bản đồ để lưu bản đồ mới.',
  ACTIVE_MAP_NOT_SET: 'Ngôi nhà chưa chọn bản đồ chính. Gia chủ cần bật một bản đồ trên trang Web trước khi chạy.',
  ROBOT_MAP_MISMATCH: 'Bản đồ trên Robot khác với bản đồ chính của nhà. Vui lòng đồng bộ lại bản đồ trên Web.',
  WORKFLOW_MAP_NOT_ACTIVE: 'Quy trình này dùng bản đồ cũ không phải bản đồ chính hiện tại.',
  MAP_NOT_FOUND: 'Không tìm thấy bản đồ phù hợp cho ngôi nhà.',
  MAP_NOT_READY: 'Bản đồ chưa sẵn sàng để sử dụng.',
  CAMERA_DISABLED: 'Camera trên Robot hiện đang tắt hoặc không khả dụng.',
  HOUSE_POLICY_DENIED: 'Bạn chưa được cấp quyền thực hiện tính năng này.',
};

const ERROR_MESSAGES_EN: Record<string, string> = {
  ROBOT_MAP_UNAVAILABLE: 'The home map is not loaded on the robot yet.',
  ROBOT_CONFIGURATION_NOT_APPLIED: 'The robot is still applying home settings. Please try again in a moment.',
  WORKFLOW_ACTION_NOT_EXECUTABLE: 'This workflow contains a step the robot cannot run yet.',
  WORKFLOW_ACTION_RETIRED: 'This action has been replaced. Please update the workflow on the Web portal.',
  WORKFLOW_NOT_ACTIVE: 'This workflow is currently turned off. Please turn it on from the Web portal first.',
  WORKFLOW_STATIC_CONFIG_INVALID: 'Some step settings in this workflow need to be reviewed on the Web portal.',
  CONFIG_SYNC_IN_PROGRESS: 'The robot is updating its settings. Please wait a few seconds and try again.',
  CONFIG_SYNC_CONFLICT: 'The robot is busy applying another setting update. Please wait a moment.',
  CONFIG_SYNC_UNAVAILABLE: 'Could not sync settings with the robot right now. Please try again later.',
  NAVIGATION_DISABLED: 'Automatic robot movement is currently turned off.',
  ROBOT_EXECUTION_UNAVAILABLE: 'Could not reach the robot. Please check its power and Wi-Fi connection.',
  ROBOT_OPERATION_UNAVAILABLE: 'Robot connection is temporarily unavailable. Please try again.',
  WORKFLOW_ENDPOINT_NOT_FOUND: 'A destination in this workflow is not active on the current home map.',
  MAP_MISMATCH: 'The selected map does not match the active home map.',
  GOAL_OUT_OF_MAP: 'The chosen location is outside the home map.',
  COORDINATE_OUT_OF_BOUNDS: 'The chosen location is outside the home map.',
  GOAL_IN_KEEP_OUT_ZONE: 'The chosen location is inside a restricted no-go area.',
  TARGET_IN_KEEP_OUT: 'A destination is inside a restricted no-go area.',
  TELEOP_ACTIVE: 'Someone is driving the robot manually. Stop manual driving before starting a patrol.',
  MISSION_PAUSE_UNSUPPORTED: 'Pausing mid-patrol is not supported. You can stop the patrol instead.',
  MISSION_QUEUE_BLOCKED: 'Another patrol is currently ahead in line. Please wait for it to finish.',
  ROBOT_BUSY: 'The robot is busy with another task right now. Please wait and try again.',
  NAVIGATION_EXECUTION_TIMEOUT: 'The robot took too long to reach the destination and stopped for safety.',
  NAV2_EXECUTION_FAILED: 'The robot could not reach the destination (path may be blocked by furniture or an obstacle).',
  CANCELED_BY_BACKEND: 'The patrol was stopped as requested.',
  FULL_EXECUTION_BUSY_OR_FAULTED: 'The robot is busy or needs attention before running this step.',
  FULL_ADMISSION_FAILED: 'The robot could not start this step because its location or map is not ready.',
  COMMAND_ACK_DELIVERY_UNCERTAIN: 'Did not receive confirmation from the robot. Please check its connection.',
  GATEWAY_RESTART_EXECUTION_UNCERTAIN: 'The robot restarted during this step, so the final status is being verified.',
  PREVIOUS_STEP_FAILED: 'This step did not run because a previous step did not finish.',
  EXECUTION_TIMEOUT: 'This step took too long and stopped automatically.',
  PATH_BLOCKED: 'The path was blocked by an obstacle.',
  PATROL_ALL_BLOCKED: 'All patrol points in this area were blocked.',
  STUCK_NO_ESCAPE: 'The robot got stuck and could not find a clear path.',
  PATROL_NAVIGATION_NOT_READY: 'The robot is not ready to patrol yet (still locating itself on the home map).',
  ROS_GRAPH_ISOLATION_LOST: 'Internal connection on the robot was interrupted. Please restart the robot if needed.',
  EXPIRED_ROS_RESULT: 'The robot took too long to report back.',
  INVALID_ROS_RESULT: 'Received an unexpected reply from the robot.',
  INVALID_ROS_SUCCESS: 'Received an unexpected completion message from the robot.',
  STALE_MQTT_CONNECTION: 'Connection to the robot was briefly interrupted.',
  GATEWAY_CLOSED: 'Robot connection closed during execution.',
  ROBOT_MODE_MAPPING: 'The robot is currently scanning a map. Finish mapping before starting a patrol.',
  ACTIVE_MAP_NOT_SET: 'No home map is active yet. Please activate a map on the Web portal first.',
  ROBOT_MAP_MISMATCH: 'The robot map does not match the active home map.',
  WORKFLOW_MAP_NOT_ACTIVE: 'This workflow uses an older map that is not currently active.',
  LOCALIZATION_EVIDENCE_MISSING: 'The robot has not confirmed its location on the map yet.',
  LOCALIZATION_UNCERTAIN: 'The robot is still finding its exact position. Please wait a few seconds.',
  LOCALIZATION_TIMEOUT: 'The robot timed out while finding its position.',
  LOCALIZATION_AMBIGUOUS: 'The robot could not tell similar areas apart.',
  LOCALIZATION_MAP_MISMATCH: 'The robot map does not match the workflow map.',
  LOCALIZATION_START_INVALID: 'The home map has no valid starting spot.',
  LOCALIZATION_SENSOR_UNAVAILABLE: 'The robot needs clearer sensor readings to find its spot.',
  LOCALIZATION_EMERGENCY_ACTIVE: 'The robot paused due to an active emergency alert.',
  LOCALIZATION_STOPPED: 'Position check stopped as requested.',
  AUTO_LOCALIZE_PUBLISHED: 'The robot found its spot on the map and is stabilizing.',
  AUTO_LOCALIZE_NO_MATCH: 'The robot could not match its spot to the home map. Check if it is inside the mapped area.',
  AUTO_LOCALIZE_AMBIGUOUS: 'Several spots look similar on the map. Move the robot to a clearer area and try again.',
  AUTO_LOCALIZE_TIMEOUT: 'Finding the robot position took too long. Please try again or set its starting spot on the Web portal.',
  SCAN_UNAVAILABLE: 'The robot has not received fresh surroundings data to find its position.',
  NAVIGATION_NOT_READY: 'The robot is not ready to move yet. Please try again shortly.',
  NOT_READY: 'The robot is not ready for this step yet.',
  CAMERA_DISABLED: 'The robot camera is currently turned off or unavailable.',
  HOUSE_POLICY_DENIED: 'You do not have permission to use this feature.',
};

const RAW_LOG_RULES: Array<{ pattern: RegExp; vi: string; en: string }> = [
  {
    pattern: /command\s+hết\s+hạn|chưa\s+có\s+bằng\s+chứng\s+robot\s+kết\s+thúc/i,
    vi: 'Robot chưa phản hồi kịp thời nên hệ thống đang kiểm tra lại trạng thái.',
    en: 'The robot did not reply in time; checking its latest status.',
  },
  {
    pattern: /alsa|parse_card|cannot find card|snd_func|audio playback failed|aplay|pulseaudio|tts failed|speaker/i,
    vi: 'Không phát được âm thanh trên Robot (loa chưa kết nối hoặc chưa sẵn sàng).',
    en: 'Could not play audio on the robot (speaker not ready).',
  },
  {
    pattern: /nav2|costmap|path[_\s-]?blocked|stuck|no[_\s-]?escape|obstacle|goal aborted|failed to plan/i,
    vi: 'Robot không thể tới điểm hẹn do lối đi có vật cản hoặc chưa tìm được đường an toàn.',
    en: 'The robot could not reach the destination because the path was blocked.',
  },
  {
    pattern: /timed?\s*out|deadline|expired/i,
    vi: 'Yêu cầu mất quá nhiều thời gian phản hồi nên đã tự dừng.',
    en: 'The request timed out and stopped automatically.',
  },
  {
    pattern: /mqtt|connection refused|broken pipe|disconnected|unreachable|broker|offline|network request failed/i,
    vi: 'Mất kết nối tạm thời với Robot. Vui lòng kiểm tra nguồn điện và Wi-Fi của Robot.',
    en: 'Lost connection to the robot. Please check robot power and Wi-Fi.',
  },
  {
    pattern: /camera|mjpeg|rtsp|videocapture|video device|no frames?/i,
    vi: 'Camera trên Robot hiện chưa sẵn sàng hoặc bị gián đoạn.',
    en: 'The robot camera is currently unavailable or interrupted.',
  },
  {
    pattern: /amcl|localiz|odom|tf error|lidar|scan unavailable|pose not free/i,
    vi: 'Robot chưa xác định được vị trí trên bản đồ nhà. Hãy thử đặt lại vị trí cho Robot trên Web.',
    en: 'The robot could not confirm its position on the home map.',
  },
  {
    pattern: /mq-?2|mq-?135|dht|i2c|adc|gpio|serial/i,
    vi: 'Không đọc được dữ liệu cảm biến trên Robot. Vui lòng kiểm tra thiết bị.',
    en: 'Could not read sensor data on the robot.',
  },
];

const CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,79}$/;
const INTERNAL_ID_PATTERN = /^(?:EP|ZONE|DOCK|MAP|WF|STEP|GOAL|CMD|REQ|ROBOT)[_-][A-Z0-9_-]+$/i;
const TECHNICAL_NOISE_PATTERN = /\.[ch](?:pp)?:|\.(?:py|java|ts|tsx):|\blib\s|\berrno\b|traceback|exception|stack\s*trace|http\s+\d{3}|\(\)/i;
const SNAKE_IDENTIFIER_PATTERN = /\b[a-z][a-z0-9]*_[a-z0-9_]+\b/;

export function isInternalCode(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return INTERNAL_ID_PATTERN.test(trimmed) || CODE_PATTERN.test(trimmed);
}

export function formatActionLabel(action: string, vi: boolean): string {
  const hit = ACTION_LABELS[(action || '').trim().toUpperCase()];
  if (hit) return vi ? hit.vi : hit.en;
  return vi ? 'Thao tác tuần tra' : 'Patrol action';
}

export function formatStatusBadge(status: string, vi: boolean) {
  const hit = MISSION_STATUS_LABELS[(status || '').trim().toUpperCase()];
  if (hit) return { label: vi ? hit.vi : hit.en, bg: hit.bg, fg: hit.fg };
  return { label: vi ? 'Đang cập nhật' : 'Updating', bg: '#F1F5F9', fg: '#475569' };
}

export function formatPolicyRuleLabel(ruleType: string, vi: boolean): string {
  const hit = POLICY_RULE_LABELS[(ruleType || '').trim().toUpperCase()];
  if (hit) return vi ? hit.vi : hit.en;
  return vi ? 'Quy tắc di chuyển' : 'Movement rule';
}

export function describeMissionError(raw: string | null | undefined, vi: boolean): string {
  const text = raw?.trim();
  if (!text) return '';

  const prefixed = /^([A-Z][A-Z0-9_]{1,79})(?::\s*(.*))?$/s.exec(text);
  const code = CODE_PATTERN.test(text) ? text : prefixed?.[1] ?? null;
  if (code) {
    const map = vi ? ERROR_MESSAGES_VI : ERROR_MESSAGES_EN;
    if (map[code]) return map[code];
    if (ERROR_MESSAGES_VI[code]) return ERROR_MESSAGES_VI[code];
  }

  for (const rule of RAW_LOG_RULES) {
    if (rule.pattern.test(text)) {
      return vi ? rule.vi : rule.en;
    }
  }

  if (
    CODE_PATTERN.test(text) ||
    TECHNICAL_NOISE_PATTERN.test(text) ||
    SNAKE_IDENTIFIER_PATTERN.test(text) ||
    text.length > 180
  ) {
    return vi
      ? 'Robot gặp sự cố trong quá trình thực hiện thao tác này. Vui lòng kiểm tra thiết bị và thử lại.'
      : 'The robot ran into an issue while running this step. Please check the device and try again.';
  }

  const cleanBody = prefixed?.[2]?.trim() || text;
  return cleanBody.replace(/\s*\(HTTP\s*\d{3}\)/gi, '').trim();
}

function formatEnumDisplay(val: unknown, vi: boolean): string {
  const upper = String(val ?? '').trim().toUpperCase();
  if (MODE_LABELS[upper]) return vi ? MODE_LABELS[upper].vi : MODE_LABELS[upper].en;
  return String(val ?? '');
}

/** Formats workflow step configuration chips without exposing coordinates or internal metadata. */
export function formatStepConfigSummary(config: unknown, vi: boolean): string[] {
  if (!config || typeof config !== 'object') return [];
  const raw = config as Record<string, unknown>;
  const lines: string[] = [];

  for (const [key, val] of Object.entries(raw)) {
    if (val === null || val === undefined || val === '' || typeof val === 'object') continue;
    if (!(key in STEP_CONFIG_KEY_LABELS)) continue;
    if (key === 'endpointKey' && raw.endpointName) continue;
    if (key === 'zoneKey' && raw.zoneName) continue;

    const labelMeta = STEP_CONFIG_KEY_LABELS[key];
    const label = vi ? labelMeta.vi : labelMeta.en;
    let formattedVal = String(val);

    if (key.toLowerCase().includes('seconds')) {
      formattedVal = vi ? `${val} giây` : `${val}s`;
    } else if (typeof val === 'boolean') {
      formattedVal = val ? (vi ? 'Có' : 'Yes') : vi ? 'Không' : 'No';
    } else if (key === 'mode') {
      formattedVal = formatEnumDisplay(val, vi);
    }

    lines.push(`${label}: ${formattedVal}`);
  }
  return lines;
}

function formatSmokeText(value: number, vi: boolean): string {
  if (value >= 600) return vi ? 'Cảnh báo khói' : 'Alert';
  if (value >= 350) return vi ? 'Cần chú ý' : 'Elevated';
  return vi ? 'An toàn' : 'Safe';
}

function formatAirText(value: number, vi: boolean): string {
  if (value >= 600) return vi ? 'Không khí kém' : 'Poor';
  if (value >= 380) return vi ? 'Trung bình' : 'Moderate';
  return vi ? 'Trong lành' : 'Fresh';
}

function resolveFriendlyTargetName(
  parsed: Record<string, unknown>,
  routePlan?: RoutePlan | null,
): string | null {
  const targetObj =
    parsed.target && typeof parsed.target === 'object'
      ? (parsed.target as Record<string, unknown>)
      : null;

  const directName =
    (typeof parsed.endpoint_name === 'string' && parsed.endpoint_name.trim()) ||
    (typeof parsed.endpointName === 'string' && parsed.endpointName.trim()) ||
    (targetObj && typeof targetObj.endpoint_name === 'string' && targetObj.endpoint_name.trim()) ||
    (targetObj && typeof targetObj.endpointName === 'string' && targetObj.endpointName.trim()) ||
    null;

  if (directName) return directName;

  const candidateKey =
    (typeof parsed.endpoint_key === 'string' && parsed.endpoint_key.trim()) ||
    (typeof parsed.endpointKey === 'string' && parsed.endpointKey.trim()) ||
    (targetObj && typeof targetObj.endpoint_key === 'string' && targetObj.endpoint_key.trim()) ||
    (targetObj && typeof targetObj.endpointKey === 'string' && targetObj.endpointKey.trim()) ||
    (typeof parsed.target === 'string' && parsed.target.trim()) ||
    null;

  if (candidateKey && routePlan?.targets?.length) {
    const matched = routePlan.targets.find((t) => t.endpointKey === candidateKey);
    if (matched?.endpointName?.trim()) {
      return matched.endpointName.trim();
    }
  }

  return candidateKey || null;
}

function resolveFriendlyZoneName(
  parsed: Record<string, unknown>,
  routePlan?: RoutePlan | null,
): string | null {
  const direct =
    (typeof parsed.zone_name === 'string' && parsed.zone_name.trim()) ||
    (typeof parsed.zoneName === 'string' && parsed.zoneName.trim()) ||
    (typeof parsed.group_name === 'string' && parsed.group_name.trim()) ||
    null;
  if (direct) return direct;

  const key =
    (typeof parsed.zone_key === 'string' && parsed.zone_key.trim()) ||
    (typeof parsed.zoneKey === 'string' && parsed.zoneKey.trim()) ||
    null;
  if (key && routePlan?.policies?.length) {
    const pol = routePlan.policies.find((p) => p.zoneKey === key);
    if (pol?.zoneName?.trim()) return pol.zoneName.trim();
  }
  return key || null;
}

/**
 * Converts a Robot/Backend STEP_RESULT `outputData` payload into plain end-user summary text.
 * Never exposes internal snake_case keys, coordinate numbers, frame IDs, or raw codes.
 */
export function formatStepOutputSummary(
  action: string,
  outputData: string | null | undefined,
  vi: boolean,
  routePlan?: RoutePlan | null,
): string {
  const raw = outputData?.trim();
  if (!raw) return '';

  let parsed: Record<string, unknown> | null = null;
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      parsed = obj as Record<string, unknown>;
    }
  } catch {
    return describeMissionError(raw, vi);
  }

  if (!parsed) return '';

  const act = (action || String(parsed.action || '')).trim().toUpperCase();

  if (act === 'MOVE_TO_POINT') {
    const targetName = resolveFriendlyTargetName(parsed, routePlan);
    if (targetName) {
      return vi ? `Đã tới ${targetName}` : `Arrived at ${targetName}`;
    }
    return vi ? 'Đã hoàn tất di chuyển tới điểm hẹn' : 'Arrived at destination';
  }

  if (act === 'RETURN_HOME' || act === 'DOCK') {
    return vi ? 'Robot đã quay về trạm sạc' : 'Robot returned to the charging dock';
  }

  if (act === 'PATROL_ZONE' || act === 'PATROL_ENDPOINT_GROUP') {
    const parts: string[] = [];
    const zoneName = resolveFriendlyZoneName(parsed, routePlan);
    if (zoneName) {
      parts.push(vi ? `Khu vực: ${zoneName}` : `Area: ${zoneName}`);
    }
    const done =
      typeof parsed.completed_waypoints === 'number'
        ? parsed.completed_waypoints
        : typeof parsed.completed_endpoints === 'number'
        ? parsed.completed_endpoints
        : Array.isArray(parsed.stops)
        ? parsed.stops.length
        : null;
    const total =
      typeof parsed.waypoint_count === 'number'
        ? parsed.waypoint_count
        : typeof parsed.member_count === 'number'
        ? parsed.member_count
        : done;
    if (done !== null && total !== null && total > 0) {
      parts.push(vi ? `Đã kiểm tra ${done}/${total} điểm` : `Checked ${done}/${total} points`);
    }
    if (typeof parsed.person_detected === 'boolean') {
      parts.push(
        parsed.person_detected
          ? vi ? 'Có ghi nhận người trong khu vực' : 'Person noticed nearby'
          : vi ? 'Không thấy người lạ' : 'No person detected',
      );
    }
    return parts.join(' · ');
  }

  if (act === 'READ_ENVIRONMENT') {
    const parts: string[] = [];
    const temp = parsed.temperature ?? parsed.temperatureC;
    const hum = parsed.humidity ?? parsed.humidityPct;
    const smoke = parsed.smoke ?? parsed.mq2_raw_adc ?? parsed.mq2RawAdc;
    const air = parsed.air_quality_raw ?? parsed.mq135_raw_adc ?? parsed.mq135RawAdc;

    if (typeof temp === 'number') parts.push(`${vi ? 'Nhiệt độ' : 'Temp'}: ${temp}°C`);
    if (typeof hum === 'number') parts.push(`${vi ? 'Độ ẩm' : 'Humidity'}: ${hum}%`);
    if (typeof smoke === 'number') {
      parts.push(`${vi ? 'Khói & khí cháy' : 'Smoke & Gas'}: ${formatSmokeText(smoke, vi)}`);
    }
    if (typeof air === 'number') {
      parts.push(`${vi ? 'Không khí' : 'Air'}: ${formatAirText(air, vi)}`);
    }
    return parts.join(' · ');
  }

  if (act === 'PERSON_DETECTION' || parsed.recognition != null || parsed.recognition_status != null) {
    const rec =
      parsed.recognition && typeof parsed.recognition === 'object'
        ? (parsed.recognition as Record<string, unknown>)
        : {};
    const status = String(
      parsed.recognition_status ||
        rec.status ||
        (parsed.unknown_person ? 'UNKNOWN' : 'UNVERIFIED'),
    ).toUpperCase();
    const displayName =
      (typeof rec.display_name === 'string' && rec.display_name.trim()) ||
      (typeof parsed.display_name === 'string' && parsed.display_name.trim()) ||
      null;
    const parts: string[] = [];
    if (status === 'KNOWN' || status === 'VISITOR') {
      const roleWord = status === 'VISITOR' ? (vi ? 'Khách quen' : 'Visitor') : (vi ? 'Người nhà' : 'Family member');
      parts.push(displayName ? `${roleWord}: ${displayName}` : roleWord);
    } else if (status === 'UNKNOWN') {
      parts.push(vi ? 'Phát hiện người lạ' : 'Stranger detected');
    } else {
      parts.push(vi ? 'Chưa xác minh khuôn mặt' : 'Face unverified');
    }
    const sim = rec.similarity ?? parsed.similarity;
    if (typeof sim === 'number' && Number.isFinite(sim)) {
      parts.push(`${vi ? 'Độ khớp' : 'Match'}: ${Math.round(sim * 100)}%`);
    }
    return parts.join(' · ');
  }

  if (act === 'ANALYZE_VISION') {
    const parts: string[] = [];
    if (typeof parsed.detected === 'boolean') {
      if (parsed.detected) {
        const count = typeof parsed.count === 'number' ? ` (${parsed.count})` : '';
        parts.push(vi ? `Phát hiện bất thường${count}` : `Issue noticed${count}`);
      } else {
        parts.push(vi ? 'Không phát hiện bất thường' : 'Everything looks normal');
      }
    }
    if (typeof parsed.max_confidence === 'number' && Number.isFinite(parsed.max_confidence)) {
      parts.push(`${vi ? 'Độ tin cậy' : 'Confidence'}: ${Math.round(parsed.max_confidence * 100)}%`);
    }
    return parts.join(' · ');
  }

  if (act === 'CAPTURE_MEDIA') {
    return vi ? 'Đã chụp ảnh lưu lại' : 'Saved captured photo';
  }

  if (act === 'PLAY_AUDIO' || act === 'SPEAK') {
    const spoken =
      (typeof parsed.text === 'string' && parsed.text.trim()) ||
      (typeof parsed.message === 'string' && parsed.message.trim()) ||
      null;
    if (spoken && !isInternalCode(spoken)) {
      return vi ? `Đã phát nội dung: "${spoken}"` : `Played message: "${spoken}"`;
    }
    return vi ? 'Đã phát thông báo qua loa Robot' : 'Played audio on the robot';
  }

  if (act === 'WAIT' || act === 'DELAY') {
    const sec = parsed.duration_seconds ?? parsed.seconds ?? parsed.waitSeconds;
    if (typeof sec === 'number') {
      return vi ? `Đã chờ ${sec} giây` : `Waited ${sec}s`;
    }
    return vi ? 'Đã tạm chờ theo lịch' : 'Completed pause';
  }

  if (act === 'CHECK_IF') {
    if (typeof parsed.condition_met === 'boolean') {
      return parsed.condition_met
        ? vi ? 'Điều kiện kiểm tra: Đạt' : 'Condition check: Matched'
        : vi ? 'Điều kiện kiểm tra: Không đạt' : 'Condition check: Not matched';
    }
    return vi ? 'Đã kiểm tra điều kiện' : 'Checked condition';
  }

  if (act === 'PUSH_ALERT' || act === 'TRIGGER_ALERT' || act === 'LOG_EVENT') {
    const msg = typeof parsed.message === 'string' ? parsed.message.trim() : '';
    if (msg && !isInternalCode(msg) && !SNAKE_IDENTIFIER_PATTERN.test(msg)) {
      return msg;
    }
    return act === 'LOG_EVENT'
      ? vi ? 'Đã ghi nhận sự kiện vào nhật ký' : 'Event recorded in logs'
      : vi ? 'Đã gửi cảnh báo tới gia đình' : 'Alert sent to household';
  }

  // Fallback for any other JSON payload: whitelist only safe, human-readable fields
  const parts: string[] = [];
  const msg = parsed.message ?? parsed.text;
  if (typeof msg === 'string' && msg.trim() && !isInternalCode(msg) && !SNAKE_IDENTIFIER_PATTERN.test(msg)) {
    parts.push(msg.trim());
  }
  const sec = parsed.duration_seconds ?? parsed.durationSeconds ?? parsed.seconds;
  if (typeof sec === 'number') {
    parts.push(`${vi ? 'Thời lượng' : 'Duration'}: ${vi ? `${sec} giây` : `${sec}s`}`);
  }
  if (typeof parsed.reached === 'boolean') {
    parts.push(parsed.reached ? (vi ? 'Đã tới nơi' : 'Arrived') : vi ? 'Chưa tới nơi' : 'Not reached');
  }
  return parts.join(' · ');
}
