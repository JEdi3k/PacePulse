package com.csit321g5.unbo.pacepulse.service;

import com.csit321g5.unbo.pacepulse.entity.Question;
import com.csit321g5.unbo.pacepulse.repository.QuestionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class QuestionService {
    @Autowired
    private QuestionRepository repo;

    public Question create(Question question) { return repo.save(question); }
    public List<Question> getAll() { return repo.findAll(); }
    public Question update(Long id, Question updated) {
        Question existing = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Question not found"));
        existing.setQuestionText(updated.getQuestionText());
        existing.setUpvoteCount(updated.getUpvoteCount());
        existing.setIsAnswered(updated.getIsAnswered());
        return repo.save(existing);
    }
    public String delete(Long id) {
        repo.deleteById(id);
        return "Question deleted successfully.";
    }
}