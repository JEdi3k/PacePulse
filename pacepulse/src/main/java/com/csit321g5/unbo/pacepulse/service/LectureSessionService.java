package com.csit321g5.unbo.pacepulse.service;

import com.csit321g5.unbo.pacepulse.entity.LectureSession;
import com.csit321g5.unbo.pacepulse.repository.LectureSessionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class LectureSessionService {
    @Autowired
    private LectureSessionRepository repo;

    public LectureSession create(LectureSession session) { return repo.save(session); }
    public List<LectureSession> getAll() { return repo.findAll(); }
    public LectureSession update(Long id, LectureSession updated) {
        LectureSession existing = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Session not found"));
        existing.setSessionPIN(updated.getSessionPIN());
        existing.setCourseTitle(updated.getCourseTitle());
        existing.setAlertThreshold(updated.getAlertThreshold());
        return repo.save(existing);
    }
    public String delete(Long id) {
        repo.deleteById(id);
        return "Session deleted successfully.";
    }
}