package com.csit321g5.unbo.pacepulse.controller;

import com.csit321g5.unbo.pacepulse.entity.FeedbackSignal;
import com.csit321g5.unbo.pacepulse.service.FeedbackSignalService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/signals")
public class FeedbackSignalController {
    @Autowired
    private FeedbackSignalService service;

    @PostMapping public FeedbackSignal create(@RequestBody FeedbackSignal signal) { return service.create(signal); }
    @GetMapping public List<FeedbackSignal> getAll() { return service.getAll(); }
    @DeleteMapping("/{id}") public String delete(@PathVariable Long id) { return service.delete(id); }
}