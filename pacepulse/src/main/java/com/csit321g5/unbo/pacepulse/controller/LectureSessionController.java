package com.csit321g5.unbo.pacepulse.controller;

import com.csit321g5.unbo.pacepulse.entity.LectureSession;
import com.csit321g5.unbo.pacepulse.service.LectureSessionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/sessions")
public class LectureSessionController {
    @Autowired
    private LectureSessionService service;

    @PostMapping public LectureSession create(@RequestBody LectureSession session) { return service.create(session); }
    @GetMapping public List<LectureSession> getAll() { return service.getAll(); }
    @PutMapping("/{id}") public LectureSession update(@PathVariable Long id, @RequestBody LectureSession session) { return service.update(id, session); }
    @DeleteMapping("/{id}") public String delete(@PathVariable Long id) { return service.delete(id); }
}