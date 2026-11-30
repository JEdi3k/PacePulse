package com.csit321g5.unbo.pacepulse.controller;

import com.csit321g5.unbo.pacepulse.entity.Question;
import com.csit321g5.unbo.pacepulse.service.QuestionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/questions")
public class QuestionController {
    @Autowired
    private QuestionService service;

    @PostMapping public Question create(@RequestBody Question question) { return service.create(question); }
    @GetMapping public List<Question> getAll() { return service.getAll(); }
    @PutMapping("/{id}") public Question update(@PathVariable Long id, @RequestBody Question question) { return service.update(id, question); }
    @DeleteMapping("/{id}") public String delete(@PathVariable Long id) { return service.delete(id); }
}