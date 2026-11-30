package com.csit321g5.unbo.pacepulse.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "tbl_feedback_signal")
public class FeedbackSignal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long signalId;
    
    private String signalType;
    private String pacingVote;
    private LocalDateTime timestamp = LocalDateTime.now();

    @ManyToOne
    @JoinColumn(name = "student_id")
    private Student student;

    @ManyToOne
    @JoinColumn(name = "session_id")
    private LectureSession session;

    public FeedbackSignal() {}

    public Long getSignalId() { return signalId; }
    public void setSignalId(Long signalId) { this.signalId = signalId; }
    public String getSignalType() { return signalType; }
    public void setSignalType(String signalType) { this.signalType = signalType; }
    public String getPacingVote() { return pacingVote; }
    public void setPacingVote(String pacingVote) { this.pacingVote = pacingVote; }
    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
    public Student getStudent() { return student; }
    public void setStudent(Student student) { this.student = student; }
    public LectureSession getSession() { return session; }
    public void setSession(LectureSession session) { this.session = session; }
}