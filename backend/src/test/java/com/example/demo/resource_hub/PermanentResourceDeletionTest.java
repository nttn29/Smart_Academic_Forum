package com.example.demo.resource_hub;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.example.demo.auth.Account;
import com.example.demo.storage.FileStorageService;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

class PermanentResourceDeletionTest {
    @TempDir Path storagePath;
    private final ResourceDocumentRepository repository = mock(ResourceDocumentRepository.class);
    private final ResourceDocument document = new ResourceDocument();
    private ResourceHubService service;

    @BeforeEach
    void setup() throws IOException {
        document.id = 42L;
        document.uploaderCode = "S1";
        document.uploaderRole = "student";
        document.storageKey = "fixture.txt";
        Files.writeString(storagePath.resolve(document.storageKey), "test file");
        when(repository.findById(document.id)).thenReturn(Optional.of(document));
        when(repository.countByStorageKey(document.storageKey)).thenReturn(1L);
        var storage = new FileStorageService(storagePath.resolve("chat").toString(), storagePath.toString());
        service = new ResourceHubService(repository, storage, null, null, null);
        TransactionSynchronizationManager.initSynchronization();
    }

    @AfterEach
    void cleanup() {
        TransactionSynchronizationManager.clearSynchronization();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void anOwnerCanDeleteTheRecordAndOnlyRemovesTheFileAfterCommit() {
        actor("S1", "student");
        service.delete(document.id);
        verify(repository).delete(document);
        assertTrue(Files.exists(storagePath.resolve(document.storageKey)));
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        assertFalse(Files.exists(storagePath.resolve(document.storageKey)));
    }

    @Test
    void anUnrelatedStudentCannotDeleteTheDocument() {
        actor("S2", "student");
        assertEquals(403, assertThrows(ResponseStatusException.class,
                () -> service.delete(document.id)).getStatusCode().value());
        verify(repository, never()).delete(any(ResourceDocument.class));
        assertTrue(TransactionSynchronizationManager.getSynchronizations().isEmpty());
        assertTrue(Files.exists(storagePath.resolve(document.storageKey)));
    }

    @Test
    void sharedFilesAndRolledBackDeletesKeepTheirOriginalBytes() throws IOException {
        actor("admin", "admin");
        when(repository.countByStorageKey(document.storageKey)).thenReturn(2L);
        service.delete(document.id);
        assertTrue(TransactionSynchronizationManager.getSynchronizations().isEmpty());
        when(repository.countByStorageKey(document.storageKey)).thenReturn(1L);
        service.delete(document.id);
        for (var sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
        }
        assertEquals("test file", Files.readString(storagePath.resolve(document.storageKey)));
    }

    private static void actor(String code, String role) {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, code, role, "Test", null, null));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
}
