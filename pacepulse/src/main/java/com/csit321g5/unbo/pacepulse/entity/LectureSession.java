package com.csit321g5.unbo.pacepulse.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "tbl_lecture_session")
public class LectureSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long sessionId;
    
    private String sessionPIN;
    private String courseTitle;
    private int alertThreshold;

    @ManyToOne
    @JoinColumn(name = "instructor_id")
    private Instructor instructor;

    public LectureSession() {}

    public Long getSessionId() { return sessionId; }
    public void setSessionId(Long sessionId) { this.sessionId = sessionId; }
    public String getSessionPIN() { return sessionPIN; }
    public void setSessionPIN(String sessionPIN) { this.sessionPIN = sessionPIN; }
    public String getCourseTitle() { return courseTitle; }
    public void setCourseTitle(String courseTitle) { this.courseTitle = courseTitle; }
    public int getAlertThreshold() { return alertThreshold; }
    public void setAlertThreshold(int alertThreshold) { this.alertThreshold = alertThreshold; }
    public Instructor getInstructor() { return instructor; }
    public void setInstructor(Instructor instructor) { this.instructor = instructor; }
}