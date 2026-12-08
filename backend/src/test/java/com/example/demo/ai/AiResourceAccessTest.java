package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.example.demo.auth.Account;
import com.example.demo.auth.AccountFilter;
import com.example.demo.auth.AccountService;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import com.example.demo.resource_hub.ResourceHubService;
import com.example.demo.resource_hub.ResourcePreviewService;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

class AiResourceAccessTest {
    @AfterEach
    void clearAccount() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void missingAuthenticationNeverReachesMultipartEndpoint() throws Exception {
        var accounts = mock(AccountService.class);
        var filter = new AccountFilter(accounts);
        var response = new MockHttpServletResponse();
        var chain = new MockFilterChain();

        filter.doFilter(new MockHttpServletRequest("POST", "/api/ai/chat-with-attachment"), response, chain);

        assertEquals(401, response.getStatus());
        assertNull(chain.getRequest());
        verifyNoInteractions(accounts);
    }

    @Test
    void copilotCannotPreviewHiddenDocumentsEvenWithAdminSession() {
        authenticate("admin");
        var repository = mock(ResourceDocumentRepository.class);
        var previews = mock(ResourcePreviewService.class);
        var service = new ResourceHubService(repository, null, previews, null, null);
        var document = new ResourceDocument();
        document.storageKey = "hidden-test-document.pdf";
        document.hidden = true;
        when(repository.findById(12L)).thenReturn(Optional.of(document));

        assertEquals(404, assertThrows(ResponseStatusException.class, () -> service.documentPages(12L)).getStatusCode().value());
        verifyNoInteractions(previews);
    }

    @Test
    void copilotRejectsOversizedResourceBeforeOpeningIt() {
        authenticate("student");
        var repository = mock(ResourceDocumentRepository.class);
        var previews = mock(ResourcePreviewService.class);
        var service = new ResourceHubService(repository, null, previews, null, null);
        var document = new ResourceDocument();
        document.storageKey = "large-test-document.pdf";
        document.fileSize = 8L * 1024 * 1024 + 1;
        when(repository.findById(37L)).thenReturn(Optional.of(document));

        assertEquals(413, assertThrows(ResponseStatusException.class, () -> service.documentPages(37L)).getStatusCode().value());
        verifyNoInteractions(previews);
    }

    private static void authenticate(String role) {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, "TEST", role, "Fixture", null, null));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
}
