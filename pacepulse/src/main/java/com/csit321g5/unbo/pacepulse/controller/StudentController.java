package com.csit321g5.unbo.pacepulse.controller;

import com.csit321g5.unbo.pacepulse.entity.Student;
import com.csit321g5.unbo.pacepulse.service.StudentService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/students")
public class StudentController {
    @Autowired
    private StudentService service;

    @PostMapping public Student create(@RequestBody Student student) { return service.create(student); }
    @GetMapping public List<Student> getAll() { return service.getAll(); }
    @PutMapping("/{id}") public Student update(@PathVariable Long id, @RequestBody Student student) { return service.update(id, student); }
    @DeleteMapping("/{id}") public String delete(@PathVariable Long id) { return service.delete(id); }
}