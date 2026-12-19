<?php
			$optionsArray = array(
	'welcome' => array(
		'welcomePageSkip' => true,
		'welcomeItems' => array(
			'logo' => array(
				'menutItem' => false 
			),
			'menu' => array(
				'menutItem' => false 
			),
			'loginform_login' => array(
				'menutItem' => false 
			),
			'username_button' => array(
				'menutItem' => false 
			),
			'breadcrumb' => array(
				'menutItem' => false 
			),
			'welcome_group' => array(
				'menutItem' => true,
				'group' => true,
				'items' => null 
			) 
		) 
	),
	'fields' => array(
		'gridFields' => array( 
			 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			 
		) 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'supertop' => array( 
					'logo',
					'menu',
					'loginform_login',
					'username_button' 
				),
				'above-grid' => array( 
					'breadcrumb' 
				),
				'grid' => array( 
					'welcome_group' 
				) 
			),
			'formXtTags' => array(
				'above-grid' => array( 
					'breadcrumb' 
				) 
			),
			'itemForms' => array(
				'logo' => 'supertop',
				'menu' => 'supertop',
				'loginform_login' => 'supertop',
				'username_button' => 'supertop',
				'breadcrumb' => 'above-grid',
				'welcome_group' => 'grid' 
			),
			'itemLocations' => array(
				 
			),
			'itemVisiblity' => array(
				'menu' => 3,
				'loginform_login' => 3,
				'username_button' => 3 
			) 
		),
		'itemsByType' => array(
			'logo' => array( 
				'logo' 
			),
			'menu' => array( 
				'menu' 
			),
			'loginform_login' => array( 
				'loginform_login' 
			),
			'username_button' => array( 
				'username_button' 
			),
			'logout_link' => array( 
				'logout_link' 
			),
			'breadcrumb' => array( 
				'breadcrumb' 
			),
			'welcome_group' => array( 
				'welcome_group' 
			),
			'userinfo_link' => array( 
				'userinfo_link' 
			) 
		),
		'cellMaps' => array(
			 
		) 
	),
	'loginForm' => array(
		'loginForm' => 0 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			array(
				'id' => 'main',
				'horizontal' => true 
			) 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'menu_News1',
	'type' => 'menu',
	'layoutId' => 'topbar',
	'disabled' => 0,
	'default' => 4,
	'forms' => array(
		'supertop' => array(
			'modelId' => 'menu-topbar-menu',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						),
						array(
							'cell' => 'c2' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'logo',
						'menu' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				),
				'c2' => array(
					'model' => 'c2',
					'items' => array( 
						'loginform_login',
						'username_button' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'above-grid' => array(
			'modelId' => 'empty-above-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'breadcrumb' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'welcome',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'welcome_group' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'logo' => array(
			'type' => 'logo' 
		),
		'menu' => array(
			'type' => 'menu' 
		),
		'loginform_login' => array(
			'type' => 'loginform_login',
			'popup' => false 
		),
		'username_button' => array(
			'type' => 'username_button',
			'items' => array( 
				'userinfo_link',
				'logout_link' 
			) 
		),
		'logout_link' => array(
			'type' => 'logout_link' 
		),
		'breadcrumb' => array(
			'type' => 'breadcrumb' 
		),
		'welcome_group' => array(
			'type' => 'welcome_group',
			'linkText' => array(
				'text' => 'News1',
				'type' => 0 
			),
			'linkIcon' => null,
			'linkCSS' => '',
			'linkComments' => array(
				'text' => 'Project description',
				'type' => 0 
			),
			'items' => array( 
				 
			) 
		),
		'userinfo_link' => array(
			'type' => 'userinfo_link' 
		) 
	),
	'version' => 11,
	'businessTemplate' => 'News',
	'businessTemplatePageId' => 'menu_News',
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>