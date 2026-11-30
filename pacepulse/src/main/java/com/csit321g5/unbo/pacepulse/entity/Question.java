package com.csit321g5.unbo.pacepulse.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "tbl_question")
public class Question {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long questionId;
    
    private String questionText;
    private int upvoteCount;
    private boolean isAnswered;

    @ManyToOne
    @JoinColumn(name = "session_id")
    private LectureSession session;

    public Question() {}

    public Long getQuestionId() { return questionId; }
    public void setQuestionId(Long questionId) { this.questionId = questionId; }
    public String getQuestionText() { return questionText; }
    public void setQuestionText(String questionText) { this.questionText = questionText; }
    public int getUpvoteCount() { return upvoteCount; }
    public void setUpvoteCount(int upvoteCount) { this.upvoteCount = upvoteCount; }
    public boolean getIsAnswered() { return isAnswered; }
    public void setIsAnswered(boolean isAnswered) { this.isAnswered = isAnswered; }
    public LectureSession getSession() { return session; }
    public void setSession(LectureSession session) { this.session = session; }
}