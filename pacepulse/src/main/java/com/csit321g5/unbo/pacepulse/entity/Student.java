package com.csit321g5.unbo.pacepulse.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "tbl_student")
public class Student {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long studentId;
    
    private String anonNickname;
    private LocalDateTime joinedAt = LocalDateTime.now();
    private boolean isConfused;

    @ManyToOne
    @JoinColumn(name = "instructor_id")
    private Instructor instructor;

    public Student() {}

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }
    public String getAnonNickname() { return anonNickname; }
    public void setAnonNickname(String anonNickname) { this.anonNickname = anonNickname; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public void setJoinedAt(LocalDateTime joinedAt) { this.joinedAt = joinedAt; }
    public boolean getIsConfused() { return isConfused; }
    public void setIsConfused(boolean isConfused) { this.isConfused = isConfused; }
    public Instructor getInstructor() { return instructor; }
    public void setInstructor(Instructor instructor) { this.instructor = instructor; }
}