package com.csit321g5.unbo.pacepulse.service;

import com.csit321g5.unbo.pacepulse.entity.FeedbackSignal;
import com.csit321g5.unbo.pacepulse.repository.FeedbackSignalRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class FeedbackSignalService {
    @Autowired
    private FeedbackSignalRepository repo;

    public FeedbackSignal create(FeedbackSignal signal) { return repo.save(signal); }
    public List<FeedbackSignal> getAll() { return repo.findAll(); }
    public String delete(Long id) {
        repo.deleteById(id);
        return "Feedback signal deleted successfully.";
    }
}