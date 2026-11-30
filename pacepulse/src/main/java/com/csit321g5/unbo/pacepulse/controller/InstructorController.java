package com.csit321g5.unbo.pacepulse.controller;

import com.csit321g5.unbo.pacepulse.entity.Instructor;
import com.csit321g5.unbo.pacepulse.service.InstructorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/instructors")
public class InstructorController {
    @Autowired
    private InstructorService service;

    @PostMapping public Instructor create(@RequestBody Instructor instructor) { return service.create(instructor); }
    @GetMapping public List<Instructor> getAll() { return service.getAll(); }
    @PutMapping("/{id}") public Instructor update(@PathVariable Long id, @RequestBody Instructor instructor) { return service.update(id, instructor); }
    @DeleteMapping("/{id}") public String delete(@PathVariable Long id) { return service.delete(id); }
}