package com.example.demo.chat.service;

import com.example.demo.chat.auth.ChatTokenService;
import com.example.demo.chat.model.*;
import com.example.demo.chat.model.ChatGroupInvitation.RecipientRole;
import com.example.demo.chat.repository.*;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.security.SecureRandom;
import jakarta.annotation.PostConstruct;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ChatService {
    private final ChatTokenService tokens;
    private final StudentRepository students;
    private final ChatGroupRepository groups;
    private final ChatMemberRepository members;
    private final ChatGroupInvitationRepository invitations;
    private final ChatMessageRepository messages;
    private final ChatAttachmentRepository attachments;
    private final ApplicationEventPublisher events;
    private final com.example.demo.auth.UserAccountService userAccounts;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private record RecentSend(long time, String clientId) {}
    private final Map<Long, RecentSend> lastSend = new ConcurrentHashMap<>();
    private static final SecureRandom INVITE_RANDOM = new SecureRandom();

    public ChatService(ChatTokenService tokens, StudentRepository students, ChatGroupRepository groups,
                       ChatMemberRepository members, ChatGroupInvitationRepository invitations, ChatMessageRepository messages,
                       ChatAttachmentRepository attachments, ApplicationEventPublisher events,
                       com.example.demo.auth.UserAccountService userAccounts, org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.tokens = tokens;
        this.students = students;
        this.groups = groups;
        this.members = members;
        this.invitations = invitations;
        this.messages = messages;
        this.attachments = attachments;
        this.events = events;
        this.userAccounts = userAccounts;
        this.jdbc = jdbc;
    }

    @PostConstruct
    public void ensureLecturerGroupColumns() {
        Boolean sqlServer = jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Boolean>) conn ->
                conn.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT).contains("sql server"));
        if (!Boolean.TRUE.equals(sqlServer)) return;
        jdbc.execute("IF COL_LENGTH('dbo.chat_groups', 'created_by_lecturer_account_id') IS NULL ALTER TABLE dbo.chat_groups ADD created_by_lecturer_account_id BIGINT NULL");
        jdbc.execute("IF COL_LENGTH('dbo.chat_groups', 'invite_token') IS NULL ALTER TABLE dbo.chat_groups ADD invite_token VARCHAR(64) NULL");
        jdbc.execute("IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.chat_groups') AND name='created_by' AND is_nullable=0) ALTER TABLE dbo.chat_groups ALTER COLUMN created_by BIGINT NULL");
        jdbc.execute("IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.chat_groups') AND name='ux_chat_groups_invite_token') CREATE UNIQUE INDEX ux_chat_groups_invite_token ON dbo.chat_groups(invite_token) WHERE invite_token IS NOT NULL");
    }

    public Student authenticate(String authorization) {
        Long id = authorization != null && authorization.startsWith("Bearer ")
                ? tokens.verify(authorization.substring(7)) : null;
        if (id == null && authorization != null && authorization.startsWith("Bearer ")) {
            var claims = tokens.claims(authorization.substring(7));
            if (claims != null && claims.path("account").asBoolean(false)) {
                var account = userAccounts.authenticate(authorization);
                if (!"student".equals(account.role())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                id = jdbc.query("SELECT id FROM students WHERE account_id = ? OR (account_id IS NULL AND (student_id = ? OR email = ?))",
                        (row, number) -> row.getLong(1), account.id(), account.code(), account.code())
                        .stream().findFirst().orElse(null);
                if (id == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chưa có hồ sơ sinh viên để sử dụng chat.");
            }
        }
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Đăng nhập lại để sử dụng chat.");
        Student student = students.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!Boolean.TRUE.equals(student.getIsActive())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return student;
    }

    public ChatGroup group(Long id) {
        return groups.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhóm."));
    }

    public void requireMember(Long groupId, Long studentId) {
        if (students.findById(studentId).filter(student -> Boolean.TRUE.equals(student.getIsActive())).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (!members.existsByGroupIdAndStudentId(groupId, studentId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chưa là thành viên nhóm.");
    }

    public void requireLecturerMember(Long groupId, Long accountId) {
        var active = jdbc.query("SELECT a.id FROM user_accounts a JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email) WHERE a.id = ? AND a.role = 'LECTURER' AND a.status = 'ACTIVE' AND a.is_active = ? AND l.is_active = ?",
                (row, index) -> row.getLong(1), accountId, true, true);
        if (active.isEmpty() || jdbc.query("SELECT id FROM chat_group_lecturers WHERE group_id = ? AND account_id = ?",
                (row, index) -> row.getLong(1), groupId, accountId).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    public record GroupView(Long id, String name, String code, String description, String faculty,
                            boolean isPublic, long membersCount, String role) {}
    public record CreatedLecturerGroup(GroupView group, String inviteToken) {}
    public record GroupInvitationView(Long groupId, String groupName, String inviterName) {}
    public record MemberView(Long id, String studentId, String name, String avatarUrl, String role) {}
    public record AttachmentView(Long id, String name, String contentType, long size, String sender, Instant createdAt) {}
    public record MessageView(Long id, Long groupId, Long senderId, String senderName, String avatarUrl,
                              String content, String clientMessageId, Instant createdAt, List<AttachmentView> attachments,
                              Long senderAccountId) {}
    public record NewMessageEvent(Long groupId, MessageView message) {}
    public record MemberRemovedEvent(Long groupId, Long studentId) {}
    public record LecturerRemovedEvent(Long groupId, Long accountId) {}

    public GroupView view(ChatGroup group, Long studentId) {
        String role = members.findByGroupIdAndStudentId(group.id, studentId).map(m -> m.role).orElse(null);
        Long lecturerCount = jdbc.queryForObject("SELECT COUNT(*) FROM chat_group_lecturers WHERE group_id = ?", Long.class, group.id);
        return new GroupView(group.id, group.name, group.code, group.description, group.faculty,
                group.isPublic, members.countByGroupId(group.id) + (lecturerCount == null ? 0 : lecturerCount), role);
    }

    @Transactional(readOnly = true)
    public List<GroupView> list(Student student) {
        // Private groups are included only when the user is a member.
        return groups.findAll().stream().filter(g -> g.isPublic || members.existsByGroupIdAndStudentId(g.id, student.getId()))
                .sorted(Comparator.comparing((ChatGroup g) -> g.id).reversed()).map(g -> view(g, student.getId())).toList();
    }

    @Transactional(readOnly = true)
    public GroupView detail(Long groupId, Student student) {
        ChatGroup group = group(groupId);
        if (!group.isPublic) requireMember(groupId, student.getId());
        return view(group, student.getId());
    }

    @Transactional
    public GroupView create(Student creator, String name, String code, String description, String faculty, boolean isPublic) {
        if (name == null || name.isBlank() || name.length() > 100 || code == null || !code.matches("[A-Za-z0-9_-]{2,20}")
                || description == null || description.isBlank() || description.length() > 500
                || faculty == null || faculty.isBlank() || faculty.length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin nhóm không hợp lệ.");
        String normalizedCode = code.toUpperCase(Locale.ROOT);
        if (groups.existsByCode(normalizedCode)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã nhóm đã tồn tại.");
        ChatGroup group = new ChatGroup();
        group.name = name.trim(); group.code = normalizedCode; group.description = description.trim();
        group.faculty = faculty.trim(); group.isPublic = isPublic; group.creator = creator;
        groups.save(group);
        ChatMember owner = new ChatMember(); owner.group = group; owner.student = creator; owner.role = "OWNER";
        members.save(owner);
        return view(group, creator.getId());
    }

    @Transactional
    public CreatedLecturerGroup createLecturer(Long accountId, String name, String code, String description, String faculty, boolean isPublic) {
        if (name == null || name.isBlank() || name.length() > 100 || code == null || !code.matches("[A-Za-z0-9_-]{2,20}")
                || description == null || description.isBlank() || description.length() > 500
                || faculty == null || faculty.isBlank() || faculty.length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin nhóm không hợp lệ.");
        String normalizedCode = code.toUpperCase(Locale.ROOT);
        if (groups.existsByCode(normalizedCode)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã nhóm đã tồn tại.");
        byte[] random = new byte[24]; INVITE_RANDOM.nextBytes(random);
        ChatGroup group = new ChatGroup();
        group.name = name.trim(); group.code = normalizedCode; group.description = description.trim();
        group.faculty = faculty.trim(); group.isPublic = isPublic; group.lecturerOwnerAccountId = accountId;
        group.inviteToken = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        groups.saveAndFlush(group);
        jdbc.update("INSERT INTO chat_group_lecturers(group_id, account_id, joined_at) VALUES (?, ?, ?)",
                group.id, accountId, java.sql.Timestamp.from(Instant.now()));
        return new CreatedLecturerGroup(new GroupView(group.id, group.name, group.code, group.description, group.faculty,
                group.isPublic, 1, "OWNER"), group.inviteToken);
    }

    @Transactional(readOnly = true)
    public String lecturerInviteToken(Long groupId, Long accountId) {
        ChatGroup group = group(groupId);
        if (!accountId.equals(group.lecturerOwnerAccountId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return group.inviteToken;
    }

    private ChatGroup invitedGroup(String token) {
        if (token == null || !token.matches("[A-Za-z0-9_-]{32}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã mời không hợp lệ.");
        ChatGroup group = groups.findByInviteToken(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lời mời nhóm."));
        if (!token.equals(group.inviteToken))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lời mời nhóm.");
        return group;
    }

    @Transactional(readOnly = true)
    public GroupInvitationView previewInvite(String token) {
        ChatGroup group = invitedGroup(token);
        return new GroupInvitationView(group.id, group.name, null);
    }

    @Transactional
    public GroupView joinByInvite(String token, Student student) {
        ChatGroup group = invitedGroup(token);
        if (!members.existsByGroupIdAndStudentId(group.id, student.getId())) {
            ChatMember member = new ChatMember(); member.group = group; member.student = student;
            members.save(member);
        }
        return view(group, student.getId());
    }

    @Transactional
    public GroupView join(Long groupId, Student student) {
        ChatGroup group = group(groupId);
        if (!group.isPublic) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nhóm riêng tư cần lời mời.");
        if (!members.existsByGroupIdAndStudentId(groupId, student.getId())) {
            ChatMember member = new ChatMember(); member.group = group; member.student = student;
            members.save(member);
        }
        return view(group, student.getId());
    }

    @Transactional
    public GroupView invite(Long groupId, Student actor, String studentCode) {
        ChatGroup group = lockGroup(groupId);
        if (group.creator == null || !group.creator.getId().equals(actor.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        Student invitee = students.findByStudentId(studentCode)
                .filter(student -> Boolean.TRUE.equals(student.getIsActive()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên đang hoạt động."));
        boolean alreadyMember = members.existsByGroupIdAndStudentId(groupId, invitee.getId());
        if (!group.isPublic) {
            if (alreadyMember) throw new ResponseStatusException(HttpStatus.CONFLICT, "Sinh viên đã là thành viên nhóm.");
            queueInvitation(group, invitee.getId(), RecipientRole.STUDENT);
        } else if (!alreadyMember) {
            addStudentMember(group, invitee);
        }
        return view(group, actor.getId());
    }

    private ChatGroup lockGroup(Long id) {
        return groups.findWithLockById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhóm."));
    }

    private void addStudentMember(ChatGroup group, Student student) {
        ChatMember member = new ChatMember();
        member.group = group;
        member.student = student;
        members.save(member);
    }

    private void queueInvitation(ChatGroup group, Long recipientId, RecipientRole role) {
        if (invitations.findByGroupIdAndRecipientIdAndRecipientRole(group.id, recipientId, role).isPresent()) return;
        ChatGroupInvitation invitation = new ChatGroupInvitation();
        invitation.group = group;
        invitation.recipientId = recipientId;
        invitation.recipientRole = role;
        invitations.save(invitation);
    }

    @Transactional(readOnly = true)
    public List<GroupInvitationView> groupInvitations(Long recipientId, RecipientRole role) {
        return invitations.findByRecipientIdAndRecipientRoleOrderByIdDesc(recipientId, role).stream()
                .map(invitation -> new GroupInvitationView(invitation.group.id, invitation.group.name,
                        invitation.group.creator == null ? null : invitation.group.creator.getFullName()))
                .toList();
    }

    private ChatGroupInvitation pendingInvitation(Long groupId, Long recipientId, RecipientRole role) {
        return invitations.findByGroupIdAndRecipientIdAndRecipientRole(groupId, recipientId, role)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhóm."));
    }

    @Transactional
    public GroupView acceptStudentInvitation(Long groupId, Student student) {
        ChatGroup group = lockGroup(groupId);
        ChatGroupInvitation invitation = pendingInvitation(groupId, student.getId(), RecipientRole.STUDENT);
        if (!members.existsByGroupIdAndStudentId(groupId, student.getId())) addStudentMember(group, student);
        invitations.delete(invitation);
        return view(group, student.getId());
    }

    @Transactional
    public void declineInvitation(Long groupId, Long recipientId, RecipientRole role) {
        lockGroup(groupId);
        invitations.delete(pendingInvitation(groupId, recipientId, role));
    }

    @Transactional
    public void leave(Long groupId, Student student) {
        ChatMember member = members.findByGroupIdAndStudentId(groupId, student.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        if ("OWNER".equals(member.role)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Trưởng nhóm không thể rời nhóm.");
        members.delete(member);
        events.publishEvent(new MemberRemovedEvent(groupId, student.getId()));
    }

    @Transactional
    public void remove(Long groupId, Student actor, String studentCode) {
        ChatGroup group = group(groupId);
        if (group.creator == null || !group.creator.getId().equals(actor.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        Student target = students.findByStudentId(studentCode).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        ChatMember membership = members.findByGroupIdAndStudentId(groupId, target.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if ("OWNER".equals(membership.role)) throw new ResponseStatusException(HttpStatus.CONFLICT);
        members.delete(membership);
        events.publishEvent(new MemberRemovedEvent(groupId, target.getId()));
    }

    @Transactional(readOnly = true)
    public List<MemberView> memberList(Long groupId, Student student) {
        requireMember(groupId, student.getId());
        List<MemberView> result = new ArrayList<>(members.findByGroupIdOrderById(groupId).stream().map(m ->
                new MemberView(m.student.getId(), m.student.getStudentId(), m.student.getFullName(), m.student.getAvatarUrl(), m.role)).toList());
        result.addAll(jdbc.query("""
                SELECT a.id, COALESCE(l.lecturer_code, a.email), COALESCE(l.full_name, a.email), l.avatar_url
                FROM chat_group_lecturers gl JOIN user_accounts a ON a.id = gl.account_id
                LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email)
                WHERE gl.group_id = ?
                """, (row, index) -> new MemberView(row.getLong(1), row.getString(2), row.getString(3), row.getString(4), "LECTURER"), groupId));
        return result;
    }

    @Transactional(readOnly = true)
    public List<MessageView> history(Long groupId, Student student, Long beforeId, int limit) {
        requireMember(groupId, student.getId());
        if (limit < 1 || limit > 50 || beforeId != null && beforeId < 1)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phân trang không hợp lệ.");
        List<ChatMessage> page = beforeId == null
                ? messages.findByGroupIdOrderByIdDesc(groupId, PageRequest.of(0, limit))
                : messages.findByGroupIdAndIdLessThanOrderByIdDesc(groupId, beforeId, PageRequest.of(0, limit));
        List<MessageView> views = new ArrayList<>();
        for (int i = page.size() - 1; i >= 0; i--) views.add(view(page.get(i)));
        return views;
    }

    @Transactional
    public MessageView send(Long groupId, Student sender, String content, String clientMessageId, List<Long> attachmentIds) {
        requireMember(groupId, sender.getId());
        if (clientMessageId == null || !clientMessageId.matches("[A-Za-z0-9_-]{8,80}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "clientMessageId không hợp lệ.");
        Optional<ChatMessage> existing = messages.findByGroupIdAndSenderIdAndClientMessageId(groupId, sender.getId(), clientMessageId);
        if (existing.isPresent()) return view(existing.get());
        String text = content == null ? "" : content.trim();
        if (text.length() > 2000 || text.isEmpty() && (attachmentIds == null || attachmentIds.isEmpty()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn rỗng hoặc quá 2.000 ký tự.");
        List<ChatAttachment> pending = new ArrayList<>();
        if (attachmentIds != null) {
            if (attachmentIds.size() > 5 || new HashSet<>(attachmentIds).size() != attachmentIds.size())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa 5 tệp đính kèm.");
            for (Long id : attachmentIds) {
                ChatAttachment file = attachments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
                if (!file.group.getId().equals(groupId) || file.uploader == null || !file.uploader.getId().equals(sender.getId()) || file.message != null)
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                pending.add(file);
            }
        }
        long now = System.currentTimeMillis();
        RecentSend previous = lastSend.put(sender.getId(), new RecentSend(now, clientMessageId));
        if (previous != null && now - previous.time() < 500 && !previous.clientId().equals(clientMessageId))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Vui lòng gửi chậm lại.");
        ChatMessage message = new ChatMessage();
        message.group = group(groupId); message.sender = sender; message.content = text;
        message.clientMessageId = clientMessageId;
        messages.saveAndFlush(message);
        for (ChatAttachment file : pending) file.message = message;
        attachments.saveAll(pending);
        MessageView result = view(message);
        events.publishEvent(new NewMessageEvent(groupId, result));
        return result;
    }

    public MessageView view(ChatMessage message) {
        Long senderId = message.sender == null ? message.senderAccountId : message.sender.getId();
        String senderName = message.sender == null ? jdbc.query("SELECT COALESCE(l.full_name, a.email) FROM user_accounts a LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email) WHERE a.id = ?",
                (row, index) -> row.getString(1), message.senderAccountId).stream().findFirst().orElse("Giảng viên") : message.sender.getFullName();
        Long accountId = message.senderAccountId;
        if (accountId == null && message.sender != null) {
            List<Long> linkedAccounts = jdbc.query(
                "SELECT a.id FROM user_accounts a JOIN students s ON s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email) WHERE s.id = ? AND a.role = 'STUDENT'",
                (row, index) -> row.getLong(1), message.sender.getId());
            accountId = linkedAccounts == null ? null : linkedAccounts.stream().findFirst().orElse(null);
        }
        return new MessageView(message.id, message.group.getId(), senderId, senderName,
                message.sender == null ? null : message.sender.getAvatarUrl(), message.content, message.clientMessageId, message.createdAt,
                attachments.findByMessageId(message.id).stream().map(a ->
                        new AttachmentView(a.id, a.originalFileName, a.contentType, a.fileSize,
                                a.uploader != null ? a.uploader.getFullName() : senderName, a.createdAt)).toList(), accountId);
    }

    @Transactional(readOnly = true)
    public Optional<MessageView> existing(Long groupId, Student sender, String clientMessageId) {
        requireMember(groupId, sender.getId());
        return messages.findByGroupIdAndSenderIdAndClientMessageId(groupId, sender.getId(), clientMessageId).map(this::view);
    }

    @Transactional(readOnly = true)
    public List<GroupView> lecturerGroups(Long accountId) {
        return groups.findAll().stream().filter(group -> jdbc.query(
                "SELECT id FROM chat_group_lecturers WHERE group_id = ? AND account_id = ?",
                (row, index) -> row.getLong(1), group.id, accountId).size() > 0)
                .sorted(Comparator.comparing((ChatGroup group) -> group.id).reversed())
                .map(group -> new GroupView(group.id, group.name, group.code, group.description, group.faculty,
                        group.isPublic, members.countByGroupId(group.id) + jdbc.queryForObject(
                        "SELECT COUNT(*) FROM chat_group_lecturers WHERE group_id = ?", Long.class, group.id),
                        accountId.equals(group.lecturerOwnerAccountId) ? "OWNER" : "LECTURER"))
                .toList();
    }

    @Transactional
    public GroupView inviteLecturer(Long groupId, Student owner, Long accountId) {
        ChatGroup group = lockGroup(groupId);
        if (group.creator == null || !group.creator.getId().equals(owner.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        requireActiveLecturer(accountId);
        boolean alreadyMember = hasLecturerMember(groupId, accountId);
        if (!group.isPublic) {
            if (alreadyMember) throw new ResponseStatusException(HttpStatus.CONFLICT, "Giảng viên đã là thành viên nhóm.");
            queueInvitation(group, accountId, RecipientRole.LECTURER);
        } else if (!alreadyMember) {
            addLecturerMember(groupId, accountId);
        }
        return view(group, owner.getId());
    }

    private void requireActiveLecturer(Long accountId) {
        if (accountId == null || accountId <= 0 || jdbc.query("SELECT a.id FROM user_accounts a JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email) WHERE a.id = ? AND a.role = 'LECTURER' AND a.is_active = ? AND a.status = 'ACTIVE' AND l.is_active = ?",
                (row, index) -> row.getLong(1), accountId, true, true).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giảng viên đang hoạt động.");
    }

    private boolean hasLecturerMember(Long groupId, Long accountId) {
        return !jdbc.query("SELECT id FROM chat_group_lecturers WHERE group_id = ? AND account_id = ?",
                (row, index) -> row.getLong(1), groupId, accountId).isEmpty();
    }

    private void addLecturerMember(Long groupId, Long accountId) {
        jdbc.update("INSERT INTO chat_group_lecturers(group_id, account_id, joined_at) VALUES (?, ?, ?)",
                groupId, accountId, java.sql.Timestamp.from(Instant.now()));
    }

    @Transactional
    public void acceptLecturerInvitation(Long groupId, Long accountId) {
        lockGroup(groupId);
        ChatGroupInvitation invitation = pendingInvitation(groupId, accountId, RecipientRole.LECTURER);
        requireActiveLecturer(accountId);
        if (!hasLecturerMember(groupId, accountId)) addLecturerMember(groupId, accountId);
        invitations.delete(invitation);
    }

    @Transactional
    public void removeLecturer(Long groupId, Student owner, Long accountId) {
        ChatGroup group = group(groupId);
        if (group.creator == null || !group.creator.getId().equals(owner.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (jdbc.update("DELETE FROM chat_group_lecturers WHERE group_id = ? AND account_id = ?", groupId, accountId) == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        events.publishEvent(new LecturerRemovedEvent(groupId, accountId));
    }

    @Transactional(readOnly = true)
    public List<MessageView> lecturerHistory(Long groupId, Long accountId, Long beforeId, int limit) {
        requireLecturerMember(groupId, accountId);
        if (limit < 1 || limit > 50 || beforeId != null && beforeId < 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        List<ChatMessage> page = beforeId == null
                ? messages.findByGroupIdOrderByIdDesc(groupId, PageRequest.of(0, limit))
                : messages.findByGroupIdAndIdLessThanOrderByIdDesc(groupId, beforeId, PageRequest.of(0, limit));
        List<MessageView> result = new ArrayList<>();
        for (int i = page.size() - 1; i >= 0; i--) result.add(view(page.get(i)));
        return result;
    }

    @Transactional
    public MessageView sendLecturer(Long groupId, Long accountId, String content, String clientMessageId, List<Long> attachmentIds) {
        requireLecturerMember(groupId, accountId);
        if (clientMessageId == null || !clientMessageId.matches("[A-Za-z0-9_-]{8,80}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "clientMessageId không hợp lệ.");
        Optional<ChatMessage> existing = messages.findByGroupIdAndSenderAccountIdAndClientMessageId(groupId, accountId, clientMessageId);
        if (existing.isPresent()) return view(existing.get());
        String text = content == null ? "" : content.trim();
        if (text.length() > 2000 || (text.isEmpty() && (attachmentIds == null || attachmentIds.isEmpty())))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn rỗng hoặc quá 2.000 ký tự.");
        List<ChatAttachment> pending = new ArrayList<>();
        if (attachmentIds != null) {
            if (attachmentIds.size() > 5 || new HashSet<>(attachmentIds).size() != attachmentIds.size())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa 5 tệp đính kèm.");
            for (Long id : attachmentIds) {
                ChatAttachment file = attachments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
                if (!file.group.getId().equals(groupId) || !accountId.equals(file.uploaderAccountId) || file.message != null)
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                pending.add(file);
            }
        }
        ChatMessage message = new ChatMessage();
        message.group = group(groupId); message.senderAccountId = accountId;
        message.content = text; message.clientMessageId = clientMessageId;
        messages.saveAndFlush(message);
        for (ChatAttachment file : pending) file.message = message;
        attachments.saveAll(pending);
        MessageView result = view(message);
        events.publishEvent(new NewMessageEvent(groupId, result));
        return result;
    }

    @Transactional(readOnly = true)
    public Optional<MessageView> existingLecturer(Long groupId, Long accountId, String clientMessageId) {
        requireLecturerMember(groupId, accountId);
        return messages.findByGroupIdAndSenderAccountIdAndClientMessageId(groupId, accountId, clientMessageId).map(this::view);
    }

    @Transactional
    public void leaveLecturer(Long groupId, Long accountId) {
        requireLecturerMember(groupId, accountId);
        if (accountId.equals(group(groupId).lecturerOwnerAccountId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Giảng viên tạo nhóm không thể rời nhóm.");
        jdbc.update("DELETE FROM chat_group_lecturers WHERE group_id = ? AND account_id = ?", groupId, accountId);
        events.publishEvent(new LecturerRemovedEvent(groupId, accountId));
    }

    @Transactional
    public GroupView updateLecturer(Long groupId, Long accountId, String name, String description, String faculty, boolean isPublic) {
        ChatGroup group = group(groupId);
        if (!accountId.equals(group.lecturerOwnerAccountId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ giảng viên tạo nhóm mới có quyền chỉnh sửa cài đặt nhóm.");
        if (name == null || name.isBlank() || name.length() > 100
                || description == null || description.isBlank() || description.length() > 500
                || faculty == null || faculty.isBlank() || faculty.length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin nhóm không hợp lệ.");
        group.name = name.trim();
        group.description = description.trim();
        group.faculty = faculty.trim();
        group.isPublic = isPublic;
        groups.saveAndFlush(group);
        Long lecturerCount = jdbc.queryForObject("SELECT COUNT(*) FROM chat_group_lecturers WHERE group_id = ?", Long.class, group.id);
        return new GroupView(group.id, group.name, group.code, group.description, group.faculty,
                group.isPublic, members.countByGroupId(group.id) + (lecturerCount == null ? 0 : lecturerCount), "OWNER");
    }

    @Transactional
    public void disbandLecturer(Long groupId, Long accountId) {
        ChatGroup group = group(groupId);
        if (!accountId.equals(group.lecturerOwnerAccountId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ giảng viên tạo nhóm mới có quyền giải tán nhóm.");
        List<Long> studentIds = members.findStudentIdsByGroupId(groupId);
        List<Long> lecturerIds = jdbc.query("SELECT account_id FROM chat_group_lecturers WHERE group_id = ? AND account_id <> ?",
                (row, index) -> row.getLong(1), groupId, accountId);
        jdbc.update("DELETE FROM chat_attachments WHERE group_id = ?", groupId);
        jdbc.update("DELETE FROM chat_messages WHERE group_id = ?", groupId);
        jdbc.update("DELETE FROM chat_members WHERE group_id = ?", groupId);
        jdbc.update("DELETE FROM chat_group_lecturers WHERE group_id = ?", groupId);
        jdbc.update("DELETE FROM chat_groups WHERE id = ?", groupId);
        for (Long studentId : studentIds) events.publishEvent(new MemberRemovedEvent(groupId, studentId));
        for (Long lecturerId : lecturerIds) events.publishEvent(new LecturerRemovedEvent(groupId, lecturerId));
    }

    @Transactional(readOnly = true)
    public List<MemberView> lecturerMemberList(Long groupId, Long accountId) {
        requireLecturerMember(groupId, accountId);
        ChatGroup group = group(groupId);
        List<MemberView> result = new ArrayList<>();
        result.addAll(jdbc.query("""
                SELECT a.id, COALESCE(l.lecturer_code, a.email), COALESCE(l.full_name, a.email), l.avatar_url
                FROM chat_group_lecturers gl JOIN user_accounts a ON a.id = gl.account_id
                LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email)
                WHERE gl.group_id = ?
                """, (row, index) -> {
            long lecturerAccountId = row.getLong(1);
            String role = Long.valueOf(lecturerAccountId).equals(group.lecturerOwnerAccountId) ? "OWNER" : "LECTURER";
            return new MemberView(lecturerAccountId, row.getString(2), row.getString(3), row.getString(4), role);
        }, groupId));
        result.addAll(members.findByGroupIdOrderById(groupId).stream().map(m ->
                new MemberView(m.student.getId(), m.student.getStudentId(), m.student.getFullName(), m.student.getAvatarUrl(), m.role)).toList());
        return result;
    }

    @Transactional
    public void removeStudentByLecturer(Long groupId, Long accountId, String studentCode) {
        ChatGroup group = group(groupId);
        if (!accountId.equals(group.lecturerOwnerAccountId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ giảng viên tạo nhóm mới có quyền xóa thành viên.");
        Student target = students.findByStudentId(studentCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên."));
        ChatMember membership = members.findByGroupIdAndStudentId(groupId, target.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sinh viên không thuộc nhóm này."));
        members.delete(membership);
        events.publishEvent(new MemberRemovedEvent(groupId, target.getId()));
    }
}
