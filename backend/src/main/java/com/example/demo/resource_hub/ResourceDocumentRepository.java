package com.example.demo.resource_hub;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;

public interface ResourceDocumentRepository extends JpaRepository<ResourceDocument, Long>, JpaSpecificationExecutor<ResourceDocument> {
    Optional<ResourceDocument> findByStorageKey(String key);
    long countByStorageKey(String key);
    List<ResourceDocument> findByHiddenFalseAndStorageKeyIsNotNull(Pageable page);
    boolean existsBySubjectCode(String subjectCode);
    @Modifying
    @Query("update ResourceDocument d set d.downloads = d.downloads + 1 where d.id = :id")
    void incrementDownloads(Long id);
}
