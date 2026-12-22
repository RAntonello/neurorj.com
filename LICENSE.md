# Creator Access License for AI Training

Draft 0.3 · December 2026

## 1. Repository scope and parties

This license applies by default to **all contents of the repository** in which it appears at the root (the **Work**). It covers every path and file type, including source code, binaries, documentation, research, proofs, data, prompts, tests, configuration, images, audio, video, and model weights. It covers hidden files, nested directories, and repository files stored through large-file storage. It also covers copies and excerpts of that material distributed separately, including in archives and releases.

Coverage includes existing material when this license is adopted and additions and modifications in each revision published under it. No file header, inventory, separate notice, signature, registration, or click-through is required. Contributors who submit material for inclusion under this license grant the permissions below to the extent they have authority to do so.

A more specific license or exclusion expressly designated for particular material controls for that material. This license grants no rights in third-party material beyond the authority of the rights holder offering it here. Merely linking to an external resource, dependency, or submodule does not license its contents. Earlier grants remain unaffected.

Each rights holder offering material under this license is a **Licensor** for that material. For any Training, each Licensor whose material is used in that Training is a **Creator** unless that Licensor designates another recipient or recipients for its material in a repository notice. Each designated recipient is then a Creator in its place. A designation is optional. Repository ownership alone does not confer rights in someone else’s contribution.

**You** means the person or entity exercising permissions under this license. You are responsible for Training performed on your behalf.

## 2. Permissions and conditions

Each Licensor grants you a worldwide, nonexclusive, royalty-free license for the duration of the rights it controls in the Work to use, reproduce, modify, publish, distribute, sublicense, and sell the Work, including for commercial purposes, subject to this license.

Include this license and any applicable copyright and Creator designations with copies and substantial portions of the Work, including those in modified works and training datasets. Identify your modifications. You may license your own additions separately. Preserve these terms for the included Work and do not grant broader rights in it than you received.

You may exercise the permissions granted here without any separate acceptance procedure. Permission to copy or adapt any portion of the Work for Training is expressly conditioned on compliance with Sections 3 through 8, including delivery and the grant of perpetual redistribution rights to each Creator upon Deployment. Each Creator is an intended beneficiary entitled to enforce the obligations owed to that Creator to the extent permitted by law.

This license does not restrict fair use or other rights available independently under law. No permission under this license is needed for acts independently authorized by law.

## 3. What triggers access

**Training** means using any of the Work, directly or in a modified or translated form, as an example, target, or feedback signal to adjust model parameters, including through pretraining, fine-tuning, or reinforcement learning. It includes generating synthetic examples from the Work specifically to substitute for it in that process. Merely storing, indexing, retrieving, prompting with, or evaluating against the Work without using it for parameter updates is outside this definition. Running software as a training tool does not by itself constitute Training on its source code.

A **Covered Model** is a model resulting from Training, any successor incorporating its trained parameters, including a fine-tune, adapter combined with its base model, merge, or quantized version, and any model deliberately trained to reproduce its capabilities through distillation. Incidental use of outputs and independently trained models sharing only a name, design, or architecture are excluded. Coverage defines your obligations and does not assert ownership of model weights or outputs.

**Deployment** begins when you first use a Covered Model for a purpose beyond development, testing, or evaluation, including internal production use, or provide the model or access to it to another party outside your development team, whichever occurs first. Confidential contractors working solely on your behalf count as part of your team. Experimental checkpoints never deployed do not trigger access.

## 4. Delivery to every Creator

Within 30 calendar days after Deployment, notify each Creator under Section 8 and give each Creator a complete, independently runnable copy of that exact Covered Model at no charge. This duty applies separately to each deployed version, including internal and free deployments. Each Creator receives the full rights in Section 6 independently and may exercise them without any other Creator’s consent.

Deliver the copy directly or send working download instructions. You may verify the initial recipient’s identity and authority by reasonable means at no charge. Keep any download available throughout Deployment and for at least 90 days after the later of successful notice or retirement. If delivery fails, restore access and allow at least 90 days from renewed notice. Retirement does not excuse delivery or shorten the rights granted.

## 5. Required materials and optional hosting

Supply all trained and required base weights, adapters, model architecture and configuration, tokenizers, and documentation needed to run the deployed model. Include necessary inference software or instructions for using a freely available compatible runtime. Include a written copy of the Section 6 grant identifying the model version and the party granting the rights. No paid license, remote authorization, mandatory hosted dependency, expiration mechanism, or technical restriction may prevent independent operation, modification, or redistribution.

Hosted access, API credits, and support may supplement delivery. They cannot replace delivery or the Section 6 grant. A Creator running the model independently bears the cost of computing resources. No Creator must share a hosted account or publish the model.

## 6. Perpetual freedom to share

Upon each Deployment, you hereby grant each Creator a perpetual, irrevocable, worldwide, nonexclusive, fully paid, royalty-free, transferable license, sublicensable through unlimited tiers, under all rights you control that are necessary to exercise the following rights in the Covered Model and all materials required by Section 5.

Each Creator may, for any purpose, privately or publicly, personally or through others,

- use, run, host, reproduce, and archive the model and use its outputs,
- inspect, modify, fine-tune, merge, convert, distill, and create derivative models,
- publish, distribute, give away, sell, rent, or otherwise make available the model, its weights, any component, and any modified version, in whole or in part, to anyone, and
- assign these rights or authorize others to exercise and further sublicense any or all of them on terms the Creator chooses, including open or proprietary terms.

Each Creator decides whether, when, how, with whom, and at what price to share. You may impose no requirement of permission, payment, notice, attribution, confidentiality, recipient registration, or use of particular license terms. You may not use a separate agreement, service term, or technical measure to restrict these freedoms. A Creator may distribute anonymously and may authorize recipients to redistribute without further conditions.

Before Deployment, secure all necessary third-party permissions for every required component, including base weights, on terms sufficient to give full effect to this section. If you cannot secure them, you have no permission under this license to proceed with that Deployment. You must provide the benefit of those permissions to each Creator at Deployment. No party purports to grant rights it does not hold. That limitation does not excuse failure to obtain the required permissions.

To the fullest extent permitted by applicable law, these grants and valid sublicenses survive retirement, changes of ownership, termination of this license, and discontinuation of support. No renewal is required. Nothing in this section requires conduct prohibited by applicable law.

## 7. Transfers and separate arrangements

If you transfer weights to another party for independent deployment or further training, include this license, identify the source repository and revision, and pass along any applicable Creator designations. Make the transfer subject to Sections 3 through 9 for subsequent deployments and transfers. No separate acceptance procedure is required. You remain responsible for fulfillment, including for downstream deployments if the recipient fails to comply.

This transfer requirement does not apply to delivery to a Creator under Section 4 or to any subsequent exercise of Section 6 rights by a Creator, assignee, sublicensee, or downstream recipient. No one exercising those rights must collect signatures, identify recipients, pass on this license, or report transfers. Receiving or using a model under Section 6 alone creates no duties under Sections 2 through 9. Separate use of the original Work under this license remains subject to its terms.

You and a Creator may agree in writing to additional services, payment, or delivery arrangements. These arrangements may not replace or narrow the rights or delivery obligations in Sections 4 through 6.

## 8. Notice and verification

Identify each Creator using available repository notices, copyright statements, contribution history, and provenance records. Send notice using the Creator’s published contact information or, if unavailable, a contact channel for the source repository. Identify your legal name, the Work and version used, the Covered Model and version, the Deployment date, delivery or download instructions, the Section 6 grant, and a support contact. If you cannot identify or reach a Creator after reasonable efforts, document those efforts and, within the Section 4 deadline, publish a notice on your public website identifying the repository, revision, model, and a free way to claim delivery. Do not disclose private contact information. Keep the notice and copy available until delivery. This procedure satisfies the deadline for that Creator while direct delivery remains impossible. Deliver within 30 days after identifying and reaching the Creator. The Section 6 grant takes effect at Deployment regardless of notice or delivery.

Keep records sufficient to verify Training, model lineage, Deployment, transfers, notices, and fulfillment during Deployment and for three years afterward. Keep records of Training that has not led to Deployment for three years after the last relevant training run. On reasonable written request from a Creator identifying the Work and a suspected model, provide a signed compliance statement within 30 days, at most once per year per model unless credible evidence of breach arises. You need not disclose other contributors’ data, confidential training examples, or trade secrets to satisfy this verification requirement. This verification exception does not limit delivery under Sections 4 through 6.

## 9. Breach and termination

If you materially breach this license and fail to cure within 30 calendar days of receiving written notice describing the breach, your permissions terminate automatically. Cure includes delivering any missing materials, securing any missing permissions, and removing any unauthorized restrictions. The Licensor may reinstate terminated permissions in writing.

Termination does not cancel obligations for models resulting from Training already conducted, including later Deployment of those models, or affect any grants, assignments, or sublicenses under Section 6. Compliant recipients retain their own permissions. Remedies remain subject to applicable law.

## 10. General terms

The Work is provided as is, without warranties of any kind, including title, noninfringement, merchantability, or fitness for a particular purpose. To the extent permitted by law, the Licensor and Creators are not liable for damages resulting from use of the Work. This disclaimer does not excuse a trainer’s express obligations.

If any provision is unenforceable, the remaining provisions continue to the extent permitted by law. No later version of this license applies automatically. Applicable law determines governing law and forum.
